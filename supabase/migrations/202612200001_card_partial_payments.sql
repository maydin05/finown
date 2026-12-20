-- Additive only: no existing payment amount/date/status is backfilled or rewritten.
begin;
alter table public.payments
 add column paid_amount numeric(14,2), add column minimum_amount numeric(14,2),
 add column card_payment_history jsonb,
 add column statement_cutoff_date date, add column statement_confirmed boolean,
 add column rollover_target_id bigint references public.payments(id) on delete restrict,
 add column rollover_amount numeric(14,2), add column rollover_cutoff_inclusive boolean;
create unique index one_card_rollover_source_per_target on public.payments(rollover_target_id) where rollover_target_id is not null;
alter table public.payments add constraint card_progress_valid check (
 (paid_amount is null or (type is not distinct from 'card' and paid_amount>=0 and paid_amount<=amount))
 and (minimum_amount is null or (type is not distinct from 'card' and minimum_amount>=0 and minimum_amount<=amount))
 and (card_payment_history is null or (type is not distinct from 'card' and jsonb_typeof(card_payment_history)='array'))
 and (rollover_target_id is null or (type is not distinct from 'card' and rollover_target_id<>id and rollover_amount>0))
 and (statement_confirmed is distinct from true or (type is not distinct from 'card' and statement_cutoff_date is not null and statement_cutoff_date<=due_date))
);
create function public.card_history_paid(h jsonb) returns numeric language sql immutable set search_path=pg_catalog,public as $$
 select coalesce(sum((e->>'amount')::numeric),0) from jsonb_array_elements(coalesce(h,'[]'::jsonb)) e where e->>'voidedAt' is null and e->>'forwardedTo' is null
$$;
-- Only the narrowly scoped RPC below can mutate dated history or a linked statement.
create function public.guard_card_history() returns trigger language plpgsql security invoker set search_path=pg_catalog,public as $$
begin
 if current_user in ('authenticated','anon') then
  if row(new.paid_amount,new.minimum_amount,new.card_payment_history,new.statement_cutoff_date,new.statement_confirmed,new.rollover_target_id,new.rollover_amount,new.rollover_cutoff_inclusive)
    is distinct from row(old.paid_amount,old.minimum_amount,old.card_payment_history,old.statement_cutoff_date,old.statement_confirmed,old.rollover_target_id,old.rollover_amount,old.rollover_cutoff_inclusive)
    or (row(new.amount,new.due_date,new.is_paid,new.product_id,new.user_id,new.type) is distinct from row(old.amount,old.due_date,old.is_paid,old.product_id,old.user_id,old.type)
    and (old.statement_confirmed or old.card_payment_history is not null or old.rollover_target_id is not null or exists(select 1 from public.payments p where p.rollover_target_id=old.id)))
  then raise exception 'Tarihli kart ödemelerini ekstre ekranından düzenleyin';end if;
 end if;
 return new;
end $$;
revoke all on function public.guard_card_history() from public,anon,authenticated;
create trigger card_history_guard before insert or update on public.payments for each row execute function public.guard_card_history();
create function public.card_statement_action(p_id bigint,p_action text,p_payload jsonb,p_request_id uuid,p_expected_amount numeric,p_expected_paid numeric,p_expected_user_id uuid)
returns jsonb language plpgsql security definer set search_path=pg_catalog,public,pg_temp as $$
declare owner_id uuid:=auth.uid(); r public.payments%rowtype; t public.payments%rowtype; other public.payments%rowtype;
 ev jsonb; h jsonb; th jsonb; amount_value numeric; paid_value numeric; target_id bigint; event_date date; cutoff date; inclusive boolean; carried numeric; stamp text:=clock_timestamp()::text; event_id text; steps int:=0;
begin
 if owner_id is null or owner_id is distinct from p_expected_user_id or p_request_id is null then raise exception 'Oturum doğrulanamadı';end if;
 -- Serialize one owner's card operations, including retries, linking, backdating and voids.
 perform pg_advisory_xact_lock(hashtextextended('finown-card:'||owner_id::text,0));
 select * into r from public.payments where id=p_id and user_id=owner_id for update;
 if not found or r.type is distinct from 'card' or r.amount is null or r.product_id is null then raise exception 'Kart ekstresi bulunamadı';end if;
 if not exists(select 1 from public.products where id=r.product_id and user_id=owner_id and type='card') then raise exception 'Kart doğrulanamadı';end if;
 -- Event request IDs are globally idempotent for this owner, even after forwarding.
 if p_action='pay' then
  select p.* into other from public.payments p cross join lateral jsonb_array_elements(coalesce(p.card_payment_history,'[]')) e
   where p.user_id=owner_id and e->>'id'=p_request_id::text and e->>'forwardedTo' is null limit 1;
  if found then
   select e into ev from jsonb_array_elements(other.card_payment_history) e where e->>'id'=p_request_id::text limit 1;
   if (ev->>'amount')::numeric is distinct from (p_payload->>'amount')::numeric or (ev->>'paidOn')::date is distinct from (p_payload->>'paidOn')::date then raise exception 'İşlem kimliği farklı içerikle kullanılmış';end if;
   return to_jsonb(other);
  end if;
 end if;
 if r.amount is distinct from p_expected_amount or coalesce(r.paid_amount,case when r.is_paid then r.amount else 0 end) is distinct from p_expected_paid then raise exception 'Kayıt değişti; yenileyip tekrar deneyin';end if;
 if p_action='confirm' then
  cutoff:=(p_payload->>'cutoffDate')::date;
  if cutoff is null or cutoff>(now() at time zone 'Europe/Istanbul')::date or cutoff>coalesce((p_payload->>'dueDate')::date,r.due_date) or cutoff<coalesce((p_payload->>'dueDate')::date,r.due_date)-62 then raise exception 'Gerçek ekstre kesim tarihini kontrol edin';end if;
  if r.rollover_target_id is not null or exists(select 1 from public.payments where rollover_target_id=r.id) then raise exception 'Bağlı ekstreyi değiştirmeden önce devir bağlantısını kaldırın';end if;
  paid_value:=coalesce((p_payload->>'statementAmount')::numeric,r.amount);
  if paid_value<0 or paid_value<>round(paid_value,2) or paid_value<coalesce(r.paid_amount,case when r.is_paid then r.amount else 0 end) or date_trunc('month',coalesce((p_payload->>'dueDate')::date,r.due_date))<>date_trunc('month',r.due_date) then raise exception 'Ekstre tutarı veya ödeme dönemi geçersiz';end if;
  amount_value:=(p_payload->>'minimumAmount')::numeric;
  if amount_value is not null and (amount_value<0 or amount_value>paid_value or amount_value<>round(amount_value,2)) then raise exception 'Asgari tutar geçersiz';end if;
  update public.payments set amount=paid_value,is_paid=case when card_payment_history is not null then coalesce(paid_amount,0)>=paid_value when paid_value=0 then true else is_paid end,statement_cutoff_date=cutoff,statement_confirmed=true,minimum_amount=amount_value,due_date=coalesce((p_payload->>'dueDate')::date,r.due_date) where id=r.id returning * into r;
 elsif p_action='pay' then
  amount_value:=(p_payload->>'amount')::numeric;event_date:=(p_payload->>'paidOn')::date;
  if amount_value is null or amount_value<=0 or amount_value<>round(amount_value,2) or event_date is null or event_date>(now() at time zone 'Europe/Istanbul')::date then raise exception 'Ödeme tutarını ve tarihini kontrol edin';end if;
  -- A payment after a linked cutoff belongs to the successor. Earlier corrections need relinking.
  while r.rollover_target_id is not null loop
   select * into t from public.payments where id=r.rollover_target_id and user_id=owner_id for update;
   if not found then raise exception 'Devir bağlantısı doğrulanamadı';end if;
   if event_date<t.statement_cutoff_date or (event_date=t.statement_cutoff_date and coalesce(r.rollover_cutoff_inclusive,true)) then raise exception 'Kesim öncesi ödeme için önce devir bağlantısını kaldırıp yeniden doğrulayın';end if;
   r:=t;steps:=steps+1;if steps>120 then raise exception 'Ekstre zinciri çok uzun';end if;
  end loop;
  if r.statement_confirmed and event_date<r.statement_cutoff_date then raise exception 'Bu ödeme ekstre kesiminden önce; ilgili önceki ekstreyi seçin';end if;
  paid_value:=coalesce(r.paid_amount,case when r.is_paid then r.amount else 0 end);
  if amount_value>r.amount-paid_value then raise exception 'Ödeme kalan ekstre borcunu aşamaz';end if;
  if r.card_payment_history is null and paid_value>0 then raise exception 'Eski toplu ödeme kaydı için işlem tarihleri doğrulanmalı';end if;
  ev:=jsonb_build_object('id',p_request_id,'amount',amount_value,'paidOn',event_date,'createdAt',stamp,'requestedPaymentId',p_id);
  h:=coalesce(r.card_payment_history,'[]')||jsonb_build_array(ev);
  update public.payments set card_payment_history=h,paid_amount=public.card_history_paid(h),is_paid=(public.card_history_paid(h)>=amount) where id=r.id returning * into r;
 elsif p_action='rollover' then
  target_id:=(p_payload->>'targetId')::bigint;inclusive:=coalesce((p_payload->>'cutoffDayIncluded')::boolean,true);
  select * into t from public.payments where id=target_id and user_id=owner_id for update;
  if not found or t.type is distinct from 'card' or t.product_id is distinct from r.product_id or not coalesce(t.statement_confirmed,false) or t.amount is null or t.due_date<=r.due_date or t.statement_cutoff_date<=coalesce(r.statement_cutoff_date,r.due_date-31) then raise exception 'Aynı kartın sonraki gerçek ekstresini doğrulayın';end if;
  if r.rollover_target_id=t.id then return to_jsonb(r);end if;
  if t.is_paid and t.card_payment_history is null then raise exception 'Yeni ekstrenin geçmiş ödemeleri tarihsiz; önce doğrulayın';end if;
  if r.rollover_target_id is not null or t.rollover_target_id is not null or exists(select 1 from public.payments where rollover_target_id=t.id) then raise exception 'Ekstre zaten bağlı';end if;
  if r.card_payment_history is null and (r.is_paid or coalesce(r.paid_amount,0)>0) then raise exception 'Eski ödemenin tarihleri bilinmiyor; otomatik devir yapılamaz';end if;
  if exists(select 1 from public.payments p where p.user_id=owner_id and p.product_id=r.product_id and p.amount is not null and p.due_date>r.due_date and p.due_date<t.due_date) then raise exception 'Aradaki gerçek ekstre atlanamaz';end if;
  select r.amount-coalesce(sum((e->>'amount')::numeric),0) into carried from jsonb_array_elements(coalesce(r.card_payment_history,'[]')) e
   where e->>'voidedAt' is null and e->>'forwardedTo' is null and ((e->>'paidOn')::date<t.statement_cutoff_date or (inclusive and (e->>'paidOn')::date=t.statement_cutoff_date));
  if carried<=0 or carried>t.amount or carried is distinct from (p_payload->>'carriedAmount')::numeric then raise exception 'Devreden tutarı banka ekstresiyle doğrulayın';end if;
  h:='[]';th:=coalesce(t.card_payment_history,'[]');
  for ev in select value from jsonb_array_elements(coalesce(r.card_payment_history,'[]')) loop
   if ev->>'voidedAt' is null and ev->>'forwardedTo' is null and ((ev->>'paidOn')::date>t.statement_cutoff_date or (not inclusive and (ev->>'paidOn')::date=t.statement_cutoff_date)) then
    th:=th||jsonb_build_array(ev||jsonb_build_object('originPaymentId',r.id));
    h:=h||jsonb_build_array(ev||jsonb_build_object('forwardedTo',t.id));
   else h:=h||jsonb_build_array(ev);end if;
  end loop;
  if public.card_history_paid(th)>t.amount then raise exception 'Yeni ekstre ve ödeme kayıtları uyuşmuyor';end if;
  update public.payments set card_payment_history=h,paid_amount=public.card_history_paid(h),is_paid=false,rollover_target_id=t.id,rollover_amount=carried,rollover_cutoff_inclusive=inclusive where id=r.id returning * into r;
  update public.payments set card_payment_history=th,paid_amount=public.card_history_paid(th),is_paid=(public.card_history_paid(th)>=amount) where id=t.id;
 elsif p_action='unlink' then
  select * into t from public.payments where id=r.rollover_target_id and user_id=owner_id for update;
  if not found then raise exception 'Devir bağlantısı bulunamadı';end if;
  if t.rollover_target_id is not null then raise exception 'Önce zincirin son devir bağlantısını kaldırın';end if;
  if exists(select 1 from jsonb_array_elements(coalesce(t.card_payment_history,'[]')) e where e->>'voidedAt' is null and e->>'forwardedTo' is null and (e->>'originPaymentId')::bigint is distinct from r.id) then raise exception 'Yeni ekstrede ödeme var; önce ödeme hareketlerini kontrol edin';end if;
  select coalesce(jsonb_agg(case when (e->>'forwardedTo')::bigint=t.id then e-'forwardedTo' else e end),'[]') into h from jsonb_array_elements(coalesce(r.card_payment_history,'[]')) e;
  select coalesce(jsonb_agg(case when (e->>'originPaymentId')::bigint=r.id then e||jsonb_build_object('forwardedTo',r.id) else e end),'[]') into th from jsonb_array_elements(coalesce(t.card_payment_history,'[]')) e;
  update public.payments set card_payment_history=h,paid_amount=public.card_history_paid(h),is_paid=(public.card_history_paid(h)>=amount),rollover_target_id=null,rollover_amount=null,rollover_cutoff_inclusive=null where id=r.id returning * into r;
  update public.payments set card_payment_history=th,paid_amount=public.card_history_paid(th),is_paid=(public.card_history_paid(th)>=amount) where id=t.id;
 elsif p_action='void' then
  event_id:=p_payload->>'eventId';
  select e into ev from jsonb_array_elements(coalesce(r.card_payment_history,'[]')) e where e->>'id'=event_id limit 1;
  if ev is null or ev->>'forwardedTo' is not null then raise exception 'Ödemeyi işlendiği güncel ekstrede düzeltin';end if;
  if ev->>'voidedAt' is not null then return to_jsonb(r);end if;
  if r.rollover_target_id is not null then raise exception 'Kesim öncesi ödemeyi değiştirmek için önce devir bağlantısını kaldırın';end if;
  select coalesce(jsonb_agg(case when e->>'id'=event_id then e||jsonb_build_object('voidedAt',stamp) else e end),'[]') into h from jsonb_array_elements(r.card_payment_history) e;
  update public.payments set card_payment_history=h,paid_amount=public.card_history_paid(h),is_paid=(public.card_history_paid(h)>=amount) where id=r.id returning * into r;
  -- Keep the void visible on all forwarded audit copies; unlink must never resurrect it.
  for other in select p.* from public.payments p where p.user_id=owner_id and p.id<>r.id and exists(select 1 from jsonb_array_elements(coalesce(p.card_payment_history,'[]')) e where e->>'id'=event_id) for update loop
   select coalesce(jsonb_agg(case when e->>'id'=event_id then e||jsonb_build_object('voidedAt',stamp) else e end),'[]') into th from jsonb_array_elements(other.card_payment_history) e;
   update public.payments set card_payment_history=th,paid_amount=public.card_history_paid(th),is_paid=(rollover_target_id is null and public.card_history_paid(th)>=amount) where id=other.id;
  end loop;
 else raise exception 'İşlem geçersiz';end if;
 return to_jsonb(r);
end $$;
revoke all on function public.card_statement_action(bigint,text,jsonb,uuid,numeric,numeric,uuid) from public,anon;
grant execute on function public.card_statement_action(bigint,text,jsonb,uuid,numeric,numeric,uuid) to authenticated;
notify pgrst,'reload schema';
commit;
