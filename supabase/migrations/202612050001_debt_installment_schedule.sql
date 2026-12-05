alter table public.expense_sources
    add column installment_schedule jsonb,
    add constraint expense_installment_schedule_shape check (
        installment_schedule is null or (
            is_debt and type = 'recurring'
            and jsonb_typeof(installment_schedule) = 'object'
            and installment_schedule ?& array['from', 'rows']
            and jsonb_typeof(installment_schedule->'from') = 'string'
            and jsonb_typeof(installment_schedule->'rows') = 'array'
        )
    );
