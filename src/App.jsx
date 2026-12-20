import {CardPartialPaymentModal} from './modals/CardPartialPaymentModal';
import React, { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { supabase } from "./lib/supabase";
import { newLoanPlan, debtPlan, preservesRecordedDebtPayments } from "./domain/plans";
import { installmentScheduleDraft, installmentScheduleInput } from "./domain/sourceForm";
import { dateKey } from "./domain/finance";
import AccountDataProvider from "./context/AccountDataProvider";
import { useData } from "./context/store";

// Pages
import Login from "./pages/Login";
import Expenses from "./pages/Expenses";
import Overview from "./pages/Overview";
import Incomes from "./pages/Incomes";
import Subscriptions from "./pages/Subscriptions";
import Banks from "./pages/Banks";
import Migration from "./pages/Migration";

// Layout
import { Header } from "./components/layout/Header";
import { BottomNav } from "./components/layout/BottomNav";

// Modals
import { SourceModal } from "./modals/SourceModal";
import { BankModal } from "./modals/BankModal";
import { ProductModal } from "./modals/ProductModal";
import { NoteModal } from "./modals/NoteModal";
import { PaymentEntryModal } from "./modals/PaymentEntryModal";
import { DeleteConfirmModal } from "./modals/DeleteConfirmModal";
import { CardAmountModal } from "./modals/CardAmountModal";
import { PaymentConfirmModal } from "./modals/PaymentConfirmModal";
import { BestCardsModal } from "./modals/BestCardsModal";
import { QuickMenu } from "./modals/QuickMenu";

const FamilyPage = React.lazy(() => import('./family/FamilyServer'));

function AppContent({session,auth,router}) {
  const Router=router;
  const {
    readOnly,
    loading,
    loadError,
    fetchData,
    banks,
    products,
    expenseSources,
    trackerOwners,
    statusTracker,
    toggleTracker,
    addBank,
    editBank,
    removeBank,
    addProduct,
    editProduct,
    removeProduct,
    addSource,
    updateSource,
    deleteSource,
    upsertPayment,
    editPayment, saveCardPaymentProgress,
    removePayment,
    markSubscriptionPaid,
  } = useData();

  const [viewDate, setViewDate] = useState(new Date());

  // Navigation state
  const [paymentTab, setPaymentTab] = useState("pending");
  const [incomeTab, setIncomeTab] = useState("expected");

  // Modal State
  const [activeModal, setActiveModal] = useState("none");
  const [editingItem, setEditingItem] = useState(null);
  const [, setModalCallback] = useState(null); // For custom modal actions

  // Forms State (Lifted up)
  const [updateScope, setUpdateScope] = useState("all");
  const [effectiveDate, setEffectiveDate] = useState("");

  // Bank Form
  const [newBankName, setNewBankName] = useState("");
  const [newBankColor, setNewBankColor] = useState("from-blue-600 to-blue-800");

  // Product Form
  const [newProduct, setNewProduct] = useState({
    bankId: "",
    type: "card",
    name: "",
    cardType: "physical",
    parentCardId: "",
    last4Digits: "",
    limit: "",
    cutoffDay: "",
    paymentDueDay: "",
    installmentAmount: "",
    totalInstallments: "",
    firstPaymentDate: "",
    firstStatementMonth: "",
  });

  // Source Forms
  const initialSource = {
    title: "",
    amount: "",
    type: "recurring",
    date: "",
    endDate: "",
    note: "",
    isVariable: false,
  };
  const [sourceForm, setSourceForm] = useState({
    ...initialSource,
    category: "bills",
  });
  // We reuse sourceForm for Income, Expense, Subscription (mapped fields)

  // Note Modal
  const [noteText, setNoteText] = useState("");

  // Fetch Data on Login
  useEffect(() => {
    if (session) {
      fetchData();
    }
  }, [session, fetchData]);

  // --- Modal Handlers ---
  const closeModal = () => {
    setActiveModal("none");
    setEditingItem(null);
    setModalCallback(null);
  };

  const openModal = (type, item = null, callback = null) => {
    if (readOnly && type !== "best_cards") return;
    const addingDebt = type === "debt";
    if (addingDebt) type = "expense";
    if (type === "expense" && item?.installmentSchedule)
      item = expenseSources.find(source => source.id === item.id) || item;
    if (type === "payment_confirm") item = {...item, confirmationRequestId: crypto.randomUUID()};
    setEditingItem(item);
    setModalCallback(() => callback);

    // Reset forms based on type
    if (type === "card_partial") {
      setActiveModal("cardPartialModal");
    } else if (type === "bank") {
      setNewBankName(item ? item.name : "");
      setNewBankColor(item ? item.color : "from-blue-600 to-blue-800");
      setActiveModal("bankModal");
    } else if (type === "product") {
      setNewProduct(
        item
          ? { ...item }
          : {
              bankId: "",
              type: "card",
              name: "",
              cardType: "physical",
              parentCardId: "",
              last4Digits: "",
              limit: "",
              cutoffDay: "",
              paymentDueDay: "",
              installmentAmount: "",
              totalInstallments: "",
              firstPaymentDate: "",
              firstStatementMonth: "",
              creationRequestId: crypto.randomUUID(),
            },
      ); // simplified reset
      setActiveModal("productModal");
    } else if (["income", "expense", "subscription"].includes(type)) {
      // Map item to form
      // Important: Handle date/dueDate mapping
      const d = item
        ? item._originalDate || item.startDate || item.date || item.dueDate
        : dateKey();
      // eslint-disable-next-line no-unused-vars
      const { id: existingId, ...itemWithoutId } = item || {};
      const mapped = item
        ? { ...itemWithoutId, date: d.split("T")[0] }
        : {
            ...initialSource,
            category: type === "income" ? "salary" : "bills",
            isDebt: addingDebt,
            date: dateKey(),
          };

      // Special fields for subscription
      if (type === "subscription") {
        mapped.paymentMethodType =
          item?.paymentMethodType || item?.paymentMethod?.type || "bank";
        mapped.paymentMethodValue =
          item?.paymentMethodValue || item?.paymentMethod?.value || "";
        mapped.relatedCardId = item?.relatedCardId || "";
        mapped.billingCycle = item?.billingCycle || "monthly";
        mapped.isVariable = item?.isVariable || false;
      }
      if (type === "expense" && item?.installmentSchedule) {
        mapped.scheduleDraft = installmentScheduleDraft(item.installmentSchedule);
      }

      setSourceForm(mapped);
      setUpdateScope("all");
      setEffectiveDate("");
      setActiveModal(type + "Modal");
    } else if (type === "payment_entry") {
      setEditingItem(item);
      setActiveModal("paymentEntryModal");
    } else if (type === "note") {
      setNoteText(item ? item.note || "" : "");
      setActiveModal("noteModal");
    } else if (
      type === "delete_bank" ||
      type === "delete_product" ||
      type.startsWith("delete_")
    ) {
      const delType = type.replace("delete_", "");
      let wrapper = { type: delType, data: item };
      if (delType === "bank") {
        const countP = products.filter((p) => p.bankId == item.id).length;
        wrapper.meta = { productCount: countP };
      }
      // Check if subscription is already archived
      if (delType === "subscription" && item) {
        const archiveKey = `sub_archived_${item.id}`;
        wrapper.data = { ...item, isArchived: !!statusTracker[archiveKey] };
      }
      setEditingItem(wrapper);
      setActiveModal("deleteConfirm");
    } else if (type === "card_amount") {
      setActiveModal("cardAmountModal");
    } else if (type === "payment_confirm") {
      // Show payment confirmation modal before marking as paid
      setActiveModal("paymentConfirmModal");
    } else if (type === "best_cards") {
      // payload passed in item
      setModalCallback(item); // hack: storing list in callback state or new state?
      // Let's use editingItem for payload
      setEditingItem(item); // this will be the list
      setActiveModal("bestCardsModal");
    }
  };

  // --- Save Handlers ---
  const handleSaveBank = async () => {
    if (!newBankName) return;
    if (editingItem) {
      await editBank(editingItem.id, {
        name: newBankName,
        color: newBankColor,
      });
    } else {
      await addBank({ name: newBankName, color: newBankColor });
    }
    closeModal();
  };

  const handleSaveProduct = async () => {
    if (!newProduct.bankId || !newProduct.name)
      throw Object.assign(new Error("Banka ve ürün adı gerekli."), {
        userMessage: "Banka ve ürün adı gerekli.",
      });
    if (!editingItem && newProduct.type === "loan") newLoanPlan(newProduct);
    const payload = { ...newProduct };

    if (editingItem) {
      await editProduct(editingItem.id, payload);
    } else {
      await addProduct(payload);
    }
    closeModal();
  };

  const handleSaveSource = async (type) => {
    if (!sourceForm.title || !sourceForm.amount)
      throw Object.assign(new Error("Başlık ve tutar gerekli."), {
        userMessage: "Başlık ve tutar gerekli.",
      });

    try {
      // Prepare payload - ensure amount is number and remove id
      // eslint-disable-next-line no-unused-vars
      const { id: formId, scheduleDraft, ...formWithoutId } = sourceForm;
      const payload = {
        ...formWithoutId,
        amount: parseFloat(String(sourceForm.amount).replace(",", ".")) || 0,
      };
      if (type === "expense" && (scheduleDraft || editingItem?.installmentSchedule)) {
        payload.installmentSchedule = installmentScheduleInput(scheduleDraft);
        if (updateScope === "future" || !payload.isDebt || payload.type !== "recurring") {
          throw new Error("Özel takvimi düzenlemek için tekrarlanan borç planını kullan.");
        }
      }

      // For subscriptions, sync startDate and dayOfMonth from the date field
      if (type === "subscription" && payload.date) {
        const parsed = new Date(payload.date);
        if (!isNaN(parsed.getTime())) {
          payload.startDate = payload.date;
          payload.dayOfMonth = parsed.getDate();
        }
      }

      if (type === "expense" && payload.isDebt) {
        const candidate = { ...payload, id: editingItem?.id ?? "new" };
        const plan = debtPlan(
          candidate,
          { expenseSources: [payload], statusTracker: {} },
        );
        if (plan.error || !plan.rows.length)
          throw new Error(
            plan.error || "Borç planında en az bir ödeme gerekli.",
          );
        if (editingItem && Object.hasOwn(payload, "installmentSchedule") &&
          !preservesRecordedDebtPayments(editingItem, candidate, { expenseSources, statusTracker, trackerOwners })) {
          throw new Error("Daha önce ödenen veya durumu doğrulanacak taksitlerin tarihini ve tutarını koru.");
        }
      }

      if (editingItem) {
        if (updateScope === "future" && effectiveDate) {
          // 1. Calculate end date for old source (effectiveDate - 1 day)
          const prevDay = new Date(effectiveDate);
          prevDay.setDate(prevDay.getDate() - 1);
          const prevDayStr = prevDay.toISOString().split("T")[0];

          // 2. Update old source to end on prevDayStr
          await updateSource(type, editingItem.id, { endDate: prevDayStr });

          // 3. Insert new source starting on effectiveDate
          const newPayload = {
            ...payload,
            startDate: effectiveDate,
            date: effectiveDate,
            endDate: payload.endDate || null,
          };
          if (type === "subscription") {
            const parsed = new Date(effectiveDate);
            if (!isNaN(parsed.getTime())) {
              newPayload.startDate = effectiveDate;
              newPayload.dayOfMonth = parsed.getDate();
            }
          }
          await addSource(type, newPayload);
        } else {
          await updateSource(type, editingItem.id, payload);
        }
      } else {
        await addSource(type, payload);
      }
      closeModal();
    } catch (error) {
      console.error("Error saving source:", error);
      throw Object.assign(error, {
        userMessage:
          error.userMessage ||
          "Kaydedilemedi: " +
            error.message +
            " Bilgilerini kontrol edip tekrar deneyebilirsin.",
      });
    }
  };

  const handleDelete = async () => {
    const { type, data } = editingItem;
    if (type === "bank") await removeBank(data.id);
    else if (type === "product") await removeProduct(data.id);
    else if (type === "payment") await removePayment(data.id);
    else {
      // Hard delete: also clean up archive tracker if exists
      if (type === "subscription") {
        const archiveKey = `sub_archived_${data.id}`;
        if (statusTracker[archiveKey]) {
          await toggleTracker(archiveKey, true); // sets to false
        }
      }
      await deleteSource(type, data.id);
    }
    closeModal();
  };

  const handleSoftDelete = async () => {
    if (!editingItem) return;
    const { data } = editingItem;
    const archiveKey = `sub_archived_${data.id}`;
    await toggleTracker(archiveKey, false); // sets to true (archived)
    closeModal();
  };

  const handleReactivate = async () => {
    if (!editingItem) return;
    const { data } = editingItem;
    const archiveKey = `sub_archived_${data.id}`;
    await toggleTracker(archiveKey, true); // sets to false (active)
    closeModal();
  };

  const handleSaveNote = async () => {
    // We act on editingItem which is the source item
    // Determine type? editingItem doesn't have type info always.
    // But we opened via onOpenModal('note', item).
    // We lack type.
    // Solution: pass strict item with type or determine from context.
    // Hack: check item fields? Or pass { ...item, _sourceType: 'income' }
    // For now, let's assume we iterate all types? No.
    // Let's make openModal require type or we deduce.
    // It's safer to not implement note save until we fix type passing.
    // OR: Update all tables? Expense, Income, Sub.
    // Let's quick fix: modal should know parent collection.
    // But Note is universal.
    // Let's try to update logic in pages to pass type.
    // Page calls -> onOpenModal('note', { ...item, sourceType: 'income' })
    if (!editingItem) return;
    const type = editingItem.sourceType;
    // If undefined, we fail.
    if (type && noteText !== undefined) {
      if (["income", "expense", "subscription"].includes(type)) {
        await updateSource(type, editingItem.id, { note: noteText });
      }
    }
    closeModal();
  };

  const handleSaveCardAmount = async (amount, dueDate) => {
    // editingItem is the payment row
    if (editingItem) {
      try {
        const parsedAmount = parseFloat(String(amount).replace(",", ".")) || 0;
        const dueDateISO = dueDate || editingItem.dueDate;
        if (
          String(amount).trim() === "" ||
          !Number.isFinite(Number(String(amount).replace(",", "."))) ||
          parsedAmount < 0
        )
          throw Object.assign(new Error("Geçersiz ekstre tutarı"), {
            userMessage:
              "Geçerli bir ekstre tutarı gir. Borç yoksa 0 yazabilirsin.",
          });

        if (editingItem.isVirtual) {
          // It's a placeholder. We need to CREATE a new payment.
          // Strip virtual fields
          // eslint-disable-next-line no-unused-vars
          const { id, isVirtual, subtitle, isManual, ...rest } = editingItem;
          const payload = {
            ...rest,
            amount: parsedAmount,
            dueDate: dueDateISO,
          };
          await upsertPayment(payload); // No ID -> Insert
        } else {
          // Existing payment -> Update
          await upsertPayment({
            ...editingItem,
            amount: parsedAmount,
            dueDate: dueDateISO,
          });
        }
      } catch (error) {
        console.error("Error saving card amount:", error);
        throw Object.assign(error, {
          userMessage:
            error.userMessage ||
            "Ekstre tutarı kaydedilemedi: " + error.message,
        });
      }
    }
    closeModal();
  };

  // Month Navigation
  const nextMonth = () =>
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() + 1, 1));
  const prevMonth = () =>
    setViewDate(new Date(viewDate.getFullYear(), viewDate.getMonth() - 1, 1));

  if (!session) {
    return <Login />;
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        Yükleniyor...
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="min-h-screen flex flex-col items-center justify-center gap-4 px-6 text-center"
      >
        <p>{loadError}</p>
        <button
          onClick={fetchData}
          className="bg-blue-600 text-white p-3 rounded-xl"
        >
          Tekrar dene
        </button>
        <button className="secondary-button" onClick={() => auth.signOut()}>Çıkış yap</button>
      </div>
    );
  }

  return (
    <Router>
      <div className="app-shell">
        {/* Header always visible */}
        <Header onOpenQuickMenu={() => setActiveModal("quickMenu")} onSignOut={() => auth.signOut()} readOnly={readOnly} />
        {readOnly && <p className="shared-view-notice" role="status">Ortak görünüm · Salt okunur<span>Yalnız paylaşılan kayıtlar gösteriliyor.</span></p>}

        <div className="app-content">
          <Routes>
            <Route path="/" element={<Overview ownerId={session.user.id} onOpenModal={openModal} />} />
            <Route
              path="/expenses"
              element={
                <Expenses
                  viewDate={viewDate}
                  prevMonth={prevMonth}
                  nextMonth={nextMonth}
                  onThisMonth={() => setViewDate(new Date())}
                  onOpenModal={openModal}
                  paymentTab={paymentTab}
                  setPaymentTab={setPaymentTab}
                />
              }
            />
            <Route
              path="/incomes"
              element={
                <Incomes
                  viewDate={viewDate}
                  prevMonth={prevMonth}
                  nextMonth={nextMonth}
                  onThisMonth={() => setViewDate(new Date())}
                  onOpenModal={openModal}
                  incomeTab={incomeTab}
                  setIncomeTab={setIncomeTab}
                />
              }
            />
            <Route
              path="/subscriptions"
              element={
                <Subscriptions
                  viewDate={viewDate}
                  prevMonth={prevMonth}
                  nextMonth={nextMonth}
                  onThisMonth={() => setViewDate(new Date())}
                  onOpenModal={openModal}
                />
              }
            />
            <Route path="/banks" element={<Banks onOpenModal={openModal} />} />
            <Route path="/migration" element={readOnly ? <Navigate to="/" replace /> : <Migration />} />
            <Route path="/family" element={<React.Suspense fallback={<p>Aile bütçesi yükleniyor…</p>}><FamilyPage auth={auth} /></React.Suspense>} />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </div>

        <BottomNav onOpenQuickMenu={() => setActiveModal("quickMenu")} />

        {/* MODALS */}
        {activeModal === "quickMenu" && (
          <QuickMenu
            onClose={closeModal}
            onAction={(t) => {
              closeModal();
              openModal(t);
            }}
          />
        )}
        {activeModal === "bankModal" && (
          <BankModal
            editingItem={editingItem}
            newBankName={newBankName}
            setNewBankName={setNewBankName}
            newBankColor={newBankColor}
            setNewBankColor={setNewBankColor}
            onClose={closeModal}
            onSave={handleSaveBank}
          />
        )}
        {activeModal === "productModal" && (
          <ProductModal
            editingItem={editingItem}
            newProduct={newProduct}
            setNewProduct={setNewProduct}
            banks={banks}
            products={products}
            onClose={closeModal}
            onSave={handleSaveProduct}
          />
        )}
        {activeModal === "incomeModal" && (
          <SourceModal
            type="income"
            editingItem={editingItem}
            form={sourceForm}
            setForm={setSourceForm}
            banks={banks}
            products={products}
            updateScope={updateScope}
            setUpdateScope={setUpdateScope}
            effectiveDate={effectiveDate}
            setEffectiveDate={setEffectiveDate}
            onClose={closeModal}
            onSave={() => handleSaveSource("income")}
          />
        )}
        {activeModal === "expenseModal" && (
          <SourceModal
            type="expense"
            editingItem={editingItem}
            form={sourceForm}
            setForm={setSourceForm}
            banks={banks}
            products={products}
            updateScope={updateScope}
            setUpdateScope={setUpdateScope}
            effectiveDate={effectiveDate}
            setEffectiveDate={setEffectiveDate}
            onClose={closeModal}
            onSave={() => handleSaveSource("expense")}
          />
        )}
        {activeModal === "subscriptionModal" && (
          <SourceModal
            type="subscription"
            editingItem={editingItem}
            form={sourceForm}
            setForm={setSourceForm}
            banks={banks}
            products={products}
            updateScope={updateScope}
            setUpdateScope={setUpdateScope}
            effectiveDate={effectiveDate}
            setEffectiveDate={setEffectiveDate}
            onClose={closeModal}
            onSave={() => handleSaveSource("subscription")}
          />
        )}
        {activeModal === "deleteConfirm" && (
          <DeleteConfirmModal
            deletingItem={editingItem}
            onClose={closeModal}
            onConfirm={handleDelete}
            onSoftDelete={handleSoftDelete}
            onReactivate={handleReactivate}
          />
        )}
        {activeModal === "noteModal" && (
          <NoteModal
            item={editingItem}
            noteText={noteText}
            setNoteText={setNoteText}
            onClose={closeModal}
            onSave={handleSaveNote}
          />
        )}
        {activeModal === "cardPartialModal" && <CardPartialPaymentModal key={editingItem.id} payment={editingItem} card={products.find(card => String(card.id) === String(editingItem.productId))} onClose={closeModal} onFollowTarget={setEditingItem} onSave={async (input,record=editingItem) => {await saveCardPaymentProgress(record,input);closeModal();}}/>}
        {activeModal === "cardAmountModal" && (
          <CardAmountModal
            target={editingItem}
            onClose={closeModal}
            onSave={handleSaveCardAmount}
          />
        )}
        {activeModal === "paymentConfirmModal" && (
          <PaymentConfirmModal
            payment={editingItem}
            banks={banks}
            products={products}
            onClose={closeModal}
            onConfirm={async (payment) => {
              try {
                if (payment.isVirtual) {
                  // eslint-disable-next-line no-unused-vars
                  const { id, isVirtual, subtitle, isManual, ...payload } =
                    payment;
                  await upsertPayment({ ...payload, isPaid: true });
                } else if (payment.type === "card") {
                  await saveCardPaymentProgress(payment,{action:"pay",payload:{amount:payment.amount,paidOn:dateKey()},requestId:payment.confirmationRequestId || crypto.randomUUID()});
                } else {
                  await editPayment(payment.id, { isPaid: true, ...(payment.inheritsCardDate ? { dueDate: payment.dueDate } : {}) });
                }
                closeModal();
              } catch (error) {
                console.error("Error confirming payment:", error);
                throw error;
              }
            }}
          />
        )}
        {activeModal === "paymentEntryModal" && (
          <PaymentEntryModal
            item={editingItem}
            onClose={closeModal}
            onSave={async (amount, paidDate, note) => {
              try {
                const currentMonth = viewDate.getMonth() + 1; // 1-12
                const currentYear = viewDate.getFullYear();
                await markSubscriptionPaid(
                  editingItem.id,
                  currentYear,
                  currentMonth,
                  amount,
                  paidDate,
                  note,
                );
                closeModal();
              } catch (error) {
                console.error("Error saving subscription payment:", error);
                throw Object.assign(error, {
                  userMessage:
                    "Ödeme kaydedilemedi: " +
                    error.message +
                    " Tekrar deneyebilirsin.",
                });
              }
            }}
          />
        )}
        {activeModal === "bestCardsModal" && (
          <BestCardsModal
            bestCards={editingItem}
            banks={banks}
            onClose={closeModal}
          />
        )}
      </div>
    </Router>
  );
}

export default function App({auth=supabase.auth,Router=BrowserRouter}) {
  const [session,setSession]=useState(undefined);
  useEffect(()=>{
    let active=true,observed=false;
    const {data:{subscription}}=auth.onAuthStateChange((_event,value)=>{observed=true;if(active)setSession(value);});
    auth.getSession().then(({data})=>{if(active && !observed)setSession(data.session);});
    return()=>{active=false;subscription.unsubscribe();};
  },[auth]);
  if(session===undefined)return <p className="empty-state">Oturum kontrol ediliyor…</p>;
  if(!session)return <Login auth={auth}/>;
  return <AccountDataProvider key={session.user.id} session={session} auth={auth}><AppContent session={session} auth={auth} router={Router}/></AccountDataProvider>;
}
