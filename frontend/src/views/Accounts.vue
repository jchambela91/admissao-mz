<script setup>
import { ref, computed, onMounted } from "vue";
import { Modal } from "bootstrap";
import api from '../services/api'

const accounts = ref([]);
const transactions = ref([]);

const loadAccounts = async()=>{
    try{
         const response = await api.get("/accounts");
             accounts.value = response.data
    }catch(error){
        console.error("Erro ao carregar contas:",error)
    }    
}

const loadTransactions = async()=>{
    try{
       const response = await api.get("/transactions")
    transactions.value = response.data
    }catch(error){
       console.error("Erro ao carregar transacoes:",error) 
    }
   }

   const loadData = async () => {
    await Promise.all([
        loadAccounts(),
        loadTransactions()
    ]);
};

const totalAccounts = computed(() => {
    return accounts.value.length;
});

const totalIncome = computed(() =>
    transactions.value
        .filter(transaction => transaction.status !== "cancelled")
        .reduce(
            (total, transaction) =>
                total + Number(transaction.incomes || 0),
            0
        )
);

const totalExpenses = computed(() =>
    transactions.value
        .filter(transaction => transaction.status !== "cancelled")
        .reduce(
            (total, transaction) =>
                total + Number(transaction.expenses || 0),
            0
        )
);

const totalBalance = computed(() => {
    return accounts.value.reduce(
        (total, account) => {
            return total + Number(account.balance || 0);
        },
        0
    );

});

const accountIncome = (accountId) => {
    return transactions.value
        .filter(transaction =>
            Number(transaction.account_id) === Number(accountId) &&
            transaction.status !== "cancelled"
        )
        .reduce(
            (total, transaction) =>
                total + Number(transaction.incomes || 0),
            0
        );
};

const accountExpenses = (accountId) => {
    return transactions.value
        .filter(transaction =>
            Number(transaction.account_id) === Number(accountId) &&
            transaction.status !== "cancelled"
        )
        .reduce(
            (total, transaction) =>
                total + Number(transaction.expenses || 0),
            0
        );
};

const formatDate = (date) => {
    if (!date) return "—";
    return new Date(date).toLocaleString("pt-MZ");
};

/*
|--------------------------------------------------------------------------
| FORMULÁRIOS
|--------------------------------------------------------------------------
*/

const accountForm = ref({
    id: null,
    name: "",
    balance: 0
});

const incomeForm = ref({
    description: "",
    value: "",
    account_id: "",
});

const expenseForm = ref({
    description: "",
    value: "",
    account_id: "",
});

const reportForm = ref({
    start_date: "",
    end_date: "",
    account_id: "",
    type: "all",
    status: "active"
});

const reportData = ref(null);
const loadingReport = ref(false);

/*
|--------------------------------------------------------------------------
| MODAIS
|--------------------------------------------------------------------------
*/

const accountModalElement = ref(null);
const incomeModalElement = ref(null);
const expenseModalElement = ref(null);
const reportModalElement = ref(null);
const editModalElement = ref(null);
const deleteModalElement = ref(null);
const cancelTransactionModalElement = ref(null);

let accountModal = null;
let incomeModal = null;
let expenseModal = null;
let reportModal = null;
let editModal = null;
let deleteModal = null;
let cancelTransactionModal = null;

/*
|--------------------------------------------------------------------------
| ITEM SELECIONADO
|--------------------------------------------------------------------------
*/

const selectedAccount = ref(null);
const selectedTransaction = ref(null);

/*
|--------------------------------------------------------------------------
| FORMATAR DINHEIRO
|--------------------------------------------------------------------------
*/

const formatMoney = (value) => {
    return Number(value || 0).toLocaleString("pt-MZ", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }) + " MT";
};

const money = (value) => {
    return Number(value || 0)
        .toLocaleString(
            "pt-MZ",
            {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2
            }
        ) + " MT";

};

const openAccountModal = () => {
    accountForm.value = {
        id: null,
        name: "",
        balance: 0
    };
    accountModal.show();
};

const openIncomeModal = () => {
    incomeForm.value = {
        description: "",
        amount: "",
        account_id: ""
    };
    incomeModal.show();
};

const openExpenseModal = () => {
    expenseForm.value = {
        description: "",
        amount: "",
        account_id: "",
    };
    expenseModal.show();
};

const openReportModal = () => {
    reportModal.show();
};

const openEditModal = (account) =>{
    selectedAccount.value = account;
    accountForm.value = {
        id: account.id,
        name: account.name,
    };
    editModal.show();
};

const openDeleteModal = (account) =>{
    selectedAccount.value = account;
    deleteModal.show();

};

const openCancelTransactionModal = (transaction) =>{
    selectedTransaction.value =
        transaction;
    cancelTransactionModal.show();
};

const saveAccount = async () => {
    try {
        const response = await api.post("/accounts", {
            name: accountForm.value.name,
            balance: accountForm.value.balance
        });
        console.log("Conta cadastrada:", response.data);
        accountModal.hide();
         await loadAccounts();
    } catch (error) {
        console.error("Erro ao cadastrar conta:", error);
    }
};

const saveIncome = async () => {
    try {
        const response = await api.post("/transactions/income", {
            description: incomeForm.value.description,
            value: incomeForm.value.value,
            account_id: incomeForm.value.account_id,
        });

        console.log("Entrada registada:", response.data);

        incomeModal.hide();     
        await loadData();

    } catch (error) {
        console.error("Erro ao registar entrada:", error);

        const message =
            error.response?.data?.message ||
            "Não foi possível registar a entrada.";

        alert(message);
    }
};

const saveExpense = async () => {
   try {
        const response = await api.post("/transactions/expense", {
            description: expenseForm.value.description,
            value: expenseForm.value.value,
            account_id: expenseForm.value.account_id,
        });

        console.log("Saida registada:", response.data);

        expenseModal.hide();     
        await loadData();

    } catch (error) {
        console.error("Erro ao registar saida:", error);

        const message =
            error.response?.data?.message ||
            "Não foi possível registar a saida.";

        alert(message);
    };

};

const updateAccount = async () => {
    try {
        const id = accountForm.value.id;
        const response = await api.put(`/accounts/${id}`,{
            name: accountForm.value.name
        });
        console.log("Conta atualizada:", response.data);
        editModal.hide();
        await loadAccounts();
    } catch (error) {
        console.error("Erro ao atualizar conta:", error);
    }
};

const deleteAccount = async () => {
    try {
        if (!selectedAccount.value) return;
        const id = selectedAccount.value.id;
        const response = await api.delete(`/accounts/${id}`);
        console.log("Conta eliminada:", response.data);
        deleteModal.hide();
        selectedAccount.value = null;

        await loadAccounts();

    } catch (error) {
        console.error("Erro ao eliminar conta:", error);
        const message = error.response?.data?.message ||
            "Não foi possível eliminar a conta.";
        alert(message);
    }
};

const cancelTransaction = async () => {
    try {
        if (!selectedTransaction.value) return;
        const id = selectedTransaction.value.id;

        const response = await api.patch(`/transactions/${id}/cancel`);
        console.log("Transação cancelada:", response.data);
        cancelTransactionModal.hide();
        selectedTransaction.value = null;
        await loadData();

    } catch (error) {
        console.error("Erro ao cancelar transação:", error);

        alert(
            error.response?.data?.message ||
            "Não foi possível cancelar a transação."
        );
    }
};

const generateReport = async () => {
    try {
        loadingReport.value = true;
        const params = {
            start_date: reportForm.value.start_date || undefined,
            end_date: reportForm.value.end_date || undefined,
            account_id: reportForm.value.account_id || undefined,
            type: reportForm.value.type !== "all"
                ? reportForm.value.type
                : undefined,
            status: reportForm.value.status
        };

        const response = await api.get("/transactions/report", {
            params
        });

        reportData.value = response.data;
        console.log("RELATÓRIO:", response.data);

    } catch (error) {
        console.error("Erro ao gerar relatório:", error);

        alert(
            error.response?.data?.message ||
            "Não foi possível gerar o relatório."
        );

    } finally {
        loadingReport.value = false;
    }
};

const getReportParams = () => ({
    start_date: reportForm.value.start_date || undefined,
    end_date: reportForm.value.end_date || undefined,
    account_id: reportForm.value.account_id || undefined,
    type: reportForm.value.type !== "all" ? reportForm.value.type
            : undefined,
    status:reportForm.value.status || "active"
});

const downloadPdf = async () => {
    try {
        const response = await api.get(
            "/transactions/report/pdf",
            {
                params: getReportParams(),
                responseType: "blob"
            }
        );

        const blob = new Blob(
            [response.data],
            {
                type: "application/pdf"
            }
        );

        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = "relatorio-financeiro.pdf";
        document.body.appendChild(link);

        link.click();

        link.remove();

        URL.revokeObjectURL(url);

    } catch (error) {
        console.error(
            "Erro ao gerar PDF:",
            error
        );

        alert(
            "Não foi possível gerar o relatório PDF."
        );
    }
};

const downloadExcel = async () => {
    try {
        const response = await api.get(
            "/transactions/report/excel",
            {
                params: getReportParams(),
                responseType: "blob"
            }
        );

        const blob = new Blob(
            [response.data],
            {
                type:
                    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;
        link.download = "relatorio-financeiro.xlsx";

        document.body.appendChild(link);

        link.click();

        link.remove();

        URL.revokeObjectURL(url);

    } catch (error) {
        console.error(
            "Erro ao gerar Excel:",
            error
        );

        alert(
            "Não foi possível gerar o relatório Excel."
        );
    }
};







/*
|--------------------------------------------------------------------------
| MOUNT
|--------------------------------------------------------------------------
*/

onMounted(async() => {

    accountModal = new Modal(accountModalElement.value);
    incomeModal = new Modal(incomeModalElement.value);
    expenseModal =  new Modal(expenseModalElement.value);
    reportModal =  new Modal(reportModalElement.value); 
    editModal = new Modal(editModalElement.value);
    deleteModal = new Modal(deleteModalElement.value);
    cancelTransactionModal = new Modal(cancelTransactionModalElement.value);
    
    await loadData();

});
</script>

<template>

    <div>
        <div class="d-flex flex-column flex-xl-row justify-content-between align-items-xl-center gap-3 mb-4">
            <div>
                <h2 class="fw-bold mb-1">
                    <i class="bi bi-wallet2 me-2"></i>
                    Gestão de Contas
                </h2>

                <p class="text-muted mb-0">
                    Contas, entradas, saídas
                    e relatórios financeiros
                </p>
            </div>

            <div class="d-flex flex-wrap gap-2">
                <button class="btn btn-primary" @click="openAccountModal">
                    <i class="bi bi-plus-circle me-2"></i>
                    Nova Conta
                </button>

                <button class="btn btn-success" @click="openIncomeModal">
                    <i class="bi bi-arrow-down-circle me-2"></i>
                    Entrada
                </button>

                <button class="btn btn-danger" @click="openExpenseModal">
                    <i class="bi bi-arrow-up-circle me-2"></i>
                    Saída
                </button>

                <button class="btn btn-info text-white" @click="openReportModal">
                    <i class="bi bi-file-earmark-bar-graph me-2"></i>
                    Relatórios
                </button>
            </div>
        </div>

        <!-- ====================================================== -->
        <!-- CARDS -->
        <!-- ====================================================== -->

        <div class="row g-4 mb-4">

            <!-- CONTAS -->

            <div class="col-xl-3 col-md-6">
                <div class="card stat-card border-0 shadow-sm h-100">
                    <div class="card-body">

                        <div class="d-flex align-items-center justify-content-between">
                            <div>
                                <div class="text-muted small text-uppercase fw-semibold">
                                    Contas
                                </div>

                                <h3 class="fw-bold mt-2 mb-0">
                                    {{ totalAccounts }}
                                </h3>
                            </div>

                            <div class="stat-icon bg-primary-subtle text-primary">
                                <i class="bi bi-wallet2"></i>
                            </div>
                        </div>
                    </div>
                    <div class="card-accent bg-primary"></div>
                </div>
            </div>

            <!-- ENTRADAS -->

            <div class="col-xl-3 col-md-6">
                <div class="card stat-card border-0 shadow-sm h-100">

                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between">

                            <div>
                                <div class="text-muted small text-uppercase fw-semibold">
                                    Total Entradas
                                </div>

                                <h4 class="fw-bold text-success mt-2 mb-0">
                                    {{ money(totalIncome) }}
                                </h4>

                            </div>

                            <div class="stat-icon bg-success-subtle text-success">
                                <i class="bi bi-arrow-down-circle"></i>
                            </div>

                        </div>

                    </div>

                    <div class="card-accent bg-success"></div>

                </div>

            </div>

            <!-- SAÍDAS -->

            <div class="col-xl-3 col-md-6">

                <div class="card stat-card border-0 shadow-sm h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between">
                            <div>
                                <div class="text-muted small text-uppercase fw-semibold">
                                    Total Saídas
                                </div>

                                <h4 class="fw-bold text-danger mt-2 mb-0">
                                    {{ money(totalExpenses) }}
                                </h4>
                            </div>

                            <div class="stat-icon bg-danger-subtle text-danger">
                                <i class="bi bi-arrow-up-circle"></i>
                            </div>
                        </div>
                    </div>

                    <div class="card-accent bg-danger"></div>
                </div>
            </div>

            <!-- SALDO -->

            <div class="col-xl-3 col-md-6">
                <div class="card stat-card border-0 shadow-sm h-100">
                    <div class="card-body">
                        <div class="d-flex align-items-center justify-content-between">
                            <div>
                                <div class="text-muted small text-uppercase fw-semibold">
                                    Saldo das Contas
                                </div>

                                <h4 class="fw-bold text-warning mt-2 mb-0">
                                    {{ money(totalBalance) }}
                                </h4>
                            </div>

                            <div class="stat-icon bg-warning-subtle text-warning">
                                <i class="bi bi-cash-stack"></i>
                            </div>

                        </div>

                    </div>

                    <div class="card-accent bg-warning"></div>

                </div>

            </div>

        </div>

        <!-- ====================================================== -->
        <!-- CONTAS CADASTRADAS -->
        <!-- ====================================================== -->

        <div class="card border-0 shadow-sm mb-4">

            <div class="card-header bg-white py-3">

                <div class="d-flex justify-content-between align-items-center">

                    <h6 class="mb-0 fw-bold">

                        <i class="bi bi-wallet2 me-2 text-primary"></i>

                        Contas Cadastradas

                    </h6>

                    <span class="badge rounded-pill text-bg-light">
                        {{ accounts.length }}
                        contas
                    </span>

                </div>

            </div>

            <div class="card-body p-0">

                <div class="table-responsive">

                    <table class="table table-hover align-middle mb-0">

                        <thead class="table-light">

                            <tr>

                                <th class="ps-4">
                                    #
                                </th>

                                <th>
                                    Conta
                                </th>

                                <th>
                                    Total Entradas
                                </th>

                                <th>
                                    Total Saídas
                                </th>

                                <th>
                                    Saldo
                                </th>

                                <th class="text-center">
                                    Ações
                                </th>

                            </tr>

                        </thead>

                        <tbody>

                            <tr v-for="( account, index ) in accounts" :key="account.id">

                                <td class="ps-4">

                                    {{ index + 1 }}

                                </td>

                                <td>

                                    <div class="d-flex align-items-center gap-3">

                                        <div class="account-icon">

                                            <i class="bi bi-wallet-fill"></i>

                                        </div>

                                        <strong>
                                            {{ account.name }}
                                        </strong>

                                    </div>

                                </td>

                                <td>

                                    <span class="fw-semibold text-success">
                                      {{ money(accountIncome(account.id)) }}
                                    </span>

                                </td>

                                <td>

                                    <span class="fw-semibold text-danger">
                                        {{ money(accountExpenses(account.id)) }}
                                    </span>

                                </td>

                                <td>

                                    <span class="fw-bold text-warning">
                                        {{money(account.balance)}}
                                    </span>

                                </td>
                                <td class="text-center">
                                    <button class="btn btn-sm btn-outline-primary me-2" title="Editar" @click="openEditModal( account )">

                                        <i class="bi bi-pencil-square"></i>

                                    </button>

                                    <button class="btn btn-sm btn-outline-danger" title="Eliminar" @click="openDeleteModal( account )">

                                        <i class="bi bi-trash"></i>

                                    </button>

                                </td>

                            </tr>

                            <tr v-if="accounts.length === 0">

                                <td colspan="6" class="text-center py-5 text-muted">

                                    <i class="bi bi-wallet2 fs-1 d-block mb-2"></i>

                                    Nenhuma conta
                                    cadastrada.

                                </td>

                            </tr>

                        </tbody>

                    </table>

                </div>

            </div>

        </div>

        <!-- ====================================================== -->
        <!-- TRANSAÇÕES -->
        <!-- ====================================================== -->

        <div class="card border-0 shadow-sm">

            <div class="card-header bg-white py-3">

                <h6 class="mb-0 fw-bold">

                    <i class="bi bi-arrow-left-right me-2 text-primary"></i>

                    Transações

                </h6>

            </div>

            <div class="card-body p-0">

                <div class="table-responsive">

                    <table class="table table-hover align-middle mb-0">

                        <thead class="table-light">

                            <tr>

                                <th class="ps-4">
                                    #
                                </th>

                                <th>
                                    Descrição
                                </th>

                                <th>
                                    Entradas
                                </th>

                                <th>
                                    Saídas
                                </th>

                                <th>
                                    Conta
                                </th>
                                <th>
                                    Data
                                </th>

                                <th class="text-center">
                                    Ação
                                </th>

                            </tr>

                        </thead>

                        <tbody>

                            <tr v-for="( transaction, index ) in transactions" :key="transaction.id">

                                <td class="ps-4">

                                    {{ index + 1 }}

                                </td>

                                <td>

                                    {{
                                        transaction.description
                                    }}

                                </td>

                                <td>

                                    <span
                                        v-if="transaction.incomes > 0"
                                        class="text-success fw-semibold"
                                    >

                                        <i class="bi bi-arrow-down me-1"></i>

                                        {{
                                            money(
                                                transaction.incomes
                                            )
                                        }}

                                    </span>

                                    <span v-else class="text-muted">
                                        —
                                    </span>

                                </td>

                                <td>

                                    <span
                                        v-if="transaction.expenses > 0"
                                        class="text-danger fw-semibold"
                                    >

                                        <i class="bi bi-arrow-up me-1"></i>

                                        {{
                                            money(
                                                transaction.expenses
                                            )
                                        }}

                                    </span>

                                    <span v-else class="text-muted">
                                        —
                                    </span>

                                </td>

                                <td>

                                    <span class="badge text-bg-light border">

                                        {{
                                            transaction.account?.name
                                        }}

                                    </span>

                                </td>

                            
                                <td>
                                 {{ formatDate(transaction.createdAt) }}
                                </td>

                                <td class="text-center">

                                    <button class="btn btn-sm btn-outline-danger" title="Cancelar transação" @click="openCancelTransactionModal( transaction )">

                                        <i class="bi bi-ban"></i>

                                    </button>

                                </td>

                            </tr>

                            <tr v-if="transactions.length === 0">

                                <td colspan="8" class="text-center text-muted py-5">

                                    Nenhuma transação
                                    encontrada.

                                </td>

                            </tr>

                        </tbody>

                    </table>

                </div>

            </div>

        </div>

        <!-- ====================================================== -->
        <!-- MODAL NOVA CONTA -->
        <!-- ====================================================== -->

        <div ref="accountModalElement" class="modal fade" tabindex="-1">

            <div class="modal-dialog modal-lg modal-dialog-centered">

                <div class="modal-content border-0">

                    <form @submit.prevent="saveAccount">

                        <div class="modal-header">

                            <h5 class="modal-title fw-bold">

                                <i class="bi bi-wallet2 me-2 text-primary"></i>

                                Cadastrar Conta

                            </h5>

                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>

                        </div>

                        <div class="modal-body">

                            <div class="row g-3">

                                <div class="col-md-7">

                                    <label class="form-label">
                                        Nome da Conta *
                                    </label>

                                    <input v-model="accountForm.name" type="text" class="form-control" placeholder="Ex: M-Pesa" required>

                                </div>

                                <div class="col-md-5">

                                    <label class="form-label">
                                        Saldo Inicial
                                    </label>

                                    <div class="input-group">

                                        <input v-model="accountForm.balance" type="number" min="0" step="0.01" class="form-control">

                                        <span class="input-group-text">
                                            MT
                                        </span>

                                    </div>

                                </div>

                            </div>

                        </div>

                        <div class="modal-footer">

                            <button type="button" class="btn btn-light" data-bs-dismiss="modal">
                                Cancelar
                            </button>

                            <button type="submit" class="btn btn-primary">

                                <i class="bi bi-check-circle me-2"></i>

                                Guardar

                            </button>

                        </div>

                    </form>

                </div>

            </div>

        </div>

        <!-- ====================================================== -->
        <!-- MODAL ENTRADA -->
        <!-- ====================================================== -->

        <div ref="incomeModalElement" class="modal fade" tabindex="-1">

            <div class="modal-dialog modal-lg modal-dialog-centered">

                <div class="modal-content border-0">

                    <form @submit.prevent="saveIncome">

                        <div class="modal-header">

                            <h5 class="modal-title fw-bold text-success">

                                <i class="bi bi-arrow-down-circle me-2"></i>

                                Registar Entrada

                            </h5>

                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>

                        </div>

                        <div class="modal-body">

                            <div class="row g-3">

                                <div class="col-md-7">

                                    <label class="form-label">
                                        Descrição *
                                    </label>

                                    <input v-model="incomeForm.description" type="text" class="form-control" required>

                                </div>

                                <div class="col-md-5">

                                    <label class="form-label">
                                        Valor *
                                    </label>

                                    <div class="input-group">

                                        <input v-model="incomeForm.value" type="number" min="0.01" step="0.01" class="form-control" required>

                                        <span class="input-group-text">
                                            MT
                                        </span>

                                    </div>

                                </div>

                                <div class="col-12">

                                    <label class="form-label">
                                        Conta *
                                    </label>

                                    <select v-model="incomeForm.account_id" class="form-select" required>

                                        <option value="">
                                            Selecione...
                                        </option>

                                        <option
                                            v-for="account in accounts"
                                            :key="account.id"
                                            :value="account.id"
                                        >
                                    {{ account.name }} - {{ formatMoney(account.balance) }}
                                        </option>
                                    </select>

                                </div>

                            </div>

                        </div>

                        <div class="modal-footer">

                            <button type="button" class="btn btn-light" data-bs-dismiss="modal">
                                Cancelar
                            </button>

                            <button type="submit" class="btn btn-success">

                                <i class="bi bi-arrow-down-circle me-2"></i>

                                Registar Entrada

                            </button>

                        </div>

                    </form>

                </div>

            </div>

        </div>

        <!-- ====================================================== -->
        <!-- MODAL SAÍDA -->
        <!-- ====================================================== -->

        <div ref="expenseModalElement" class="modal fade" tabindex="-1">

            <div class="modal-dialog modal-lg modal-dialog-centered">

                <div class="modal-content border-0">

                    <form @submit.prevent="saveExpense">

                        <div class="modal-header">

                            <h5 class="modal-title fw-bold text-danger">

                                <i class="bi bi-arrow-up-circle me-2"></i>

                                Registar Saída

                            </h5>

                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>

                        </div>

                        <div class="modal-body">

                            <div class="row g-3">

                                <div class="col-md-7">

                                    <label class="form-label">
                                        Descrição *
                                    </label>

                                    <input v-model="expenseForm.description" type="text" class="form-control" required>

                                </div>

                                <div class="col-md-5">

                                    <label class="form-label">
                                        Valor *
                                    </label>

                                    <div class="input-group">

                                        <input v-model="expenseForm.value" type="number" min="0.01" step="0.01" class="form-control" required>

                                        <span class="input-group-text">
                                            MT
                                        </span>

                                    </div>

                                </div>

                                <div class="col-md-6">

                                    <label class="form-label">
                                        Conta *
                                    </label>

                                    <select v-model="expenseForm.account_id" class="form-select" required>

                                        <option value="">
                                            Selecione...
                                        </option>

                                        <option
                                            v-for="
                                                account
                                                in accounts
                                            "
                                            :key="account.id"
                                            :value="account.id"
                                        >
                                            {{ account.name }} - {{ formatMoney(account.balance) }}
                                        </option>

                                    </select>

                                </div>

                            </div>

                        </div>

                        <div class="modal-footer">

                            <button type="button" class="btn btn-light" data-bs-dismiss="modal">
                                Cancelar
                            </button>

                            <button type="submit" class="btn btn-danger">

                                <i class="bi bi-arrow-up-circle me-2"></i>

                                Registar Saída

                            </button>

                        </div>

                    </form>

                </div>

            </div>

        </div>

        <!-- ====================================================== -->
        <!-- MODAL RELATÓRIOS -->
        <!-- ====================================================== -->

        <div ref="reportModalElement" class="modal fade" tabindex="-1">

            <div class="modal-dialog modal-xl modal-dialog-centered modal-dialog-scrollable">

                <div class="modal-content border-0">

                    <div class="modal-header">

                        <h5 class="modal-title fw-bold">

                            <i class="bi bi-bar-chart me-2"></i>

                            Relatórios de Contas

                        </h5>

                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>

                    </div>

                    <div class="modal-body">

                        <div class="row g-3">

                            <div class="col-md-4">

                                <label class="form-label">
                                    Data Inicial
                                </label>

                                <input v-model="reportForm.start_date" type="date" class="form-control">

                            </div>

                            <div class="col-md-4">

                                <label class="form-label">
                                    Data Final
                                </label>

                                <input v-model="reportForm.end_date" type="date" class="form-control">

                            </div>

                            <div class="col-md-4">

                                <label class="form-label">
                                    Conta
                                </label>

                                <select v-model="reportForm.account_id" class="form-select">

                                    <option value="">
                                        Todas
                                    </option>
                                <option v-for="account in accounts" :key="account.id" :value="account.id">
                                         {{ account.name }}
                                           </option>
                                </select>

                            </div>
                            <div class="mt-3">
                               <label class="form-label">Tipo de movimento</label>

                             <select v-model="reportForm.type" class="form-select">
                                    <option value="all">Todos</option>
                              <option value="income">Entradas</option>
                                   <option value="expense">Saídas</option>
                                         </select>
                             </div>

                             <div class="mt-3">
                                <label class="form-label">Estado</label>

                                <select v-model="reportForm.status" class="form-select">
                                  <option value="active">Ativas</option>
                                       <option value="cancelled">Canceladas</option>
                                       <option value="all">Todas</option>
                                        </select>
                                       </div>

                                       <button type="button" class="btn btn-primary" @click="generateReport">
    <span v-if="loadingReport" class="spinner-border spinner-border-sm me-2"></span>
    <i v-else class="bi bi-search me-2"></i>
    Visualizar
             </button>
             <!-- VISUALIZAÇÃO DO RELATÓRIO -->
<div v-if="reportData" class="mt-4">

    <!-- RESUMO -->
    <div class="row g-3 mb-4">
        <div class="col-md-3">
            <div class="border rounded-3 p-3 h-100">
                <small class="text-muted d-block">Transações</small>
                <strong class="fs-5">
                    {{ reportData.summary.totalTransactions }}
                </strong>
            </div>
        </div>

        <div class="col-md-3">
            <div class="border rounded-3 p-3 h-100">
                <small class="text-muted d-block">Entradas</small>
                <strong class="fs-5 text-success">
                    {{ money(reportData.summary.totalIncome) }}
                </strong>
            </div>
        </div>

        <div class="col-md-3">
            <div class="border rounded-3 p-3 h-100">
                <small class="text-muted d-block">Saídas</small>
                <strong class="fs-5 text-danger">
                    {{ money(reportData.summary.totalExpenses) }}
                </strong>
            </div>
        </div>

        <div class="col-md-3">
            <div class="border rounded-3 p-3 h-100">
                <small class="text-muted d-block">Resultado</small>

                <strong
                    class="fs-5"
                    :class="reportData.summary.result >= 0
                        ? 'text-success'
                        : 'text-danger'"
                >
                    {{ money(reportData.summary.result) }}
                </strong>
            </div>
        </div>
    </div>

    <!-- TABELA -->
    <div class="table-responsive border rounded-3">
        <table class="table table-sm table-hover align-middle mb-0">
            <thead class="table-light">
                <tr>
                    <th>Data</th>
                    <th>Descrição</th>
                    <th>Conta</th>
                    <th class="text-end">Entrada</th>
                    <th class="text-end">Saída</th>
                    <th>Estado</th>
                </tr>
            </thead>

            <tbody>
                <tr
                    v-for="transaction in reportData.transactions"
                    :key="transaction.id"
                >
                    <td class="text-nowrap">
                        {{ formatDate(transaction.createdAt) }}
                    </td>

                    <td>
                        {{ transaction.description }}
                    </td>

                    <td>
                        {{ transaction.account?.name || "—" }}
                    </td>

                    <td class="text-end text-success fw-semibold">
                        <span v-if="Number(transaction.incomes) > 0">
                            {{ money(transaction.incomes) }}
                        </span>
                        <span v-else class="text-muted">—</span>
                    </td>

                    <td class="text-end text-danger fw-semibold">
                        <span v-if="Number(transaction.expenses) > 0">
                            {{ money(transaction.expenses) }}
                        </span>
                        <span v-else class="text-muted">—</span>
                    </td>

                    <td>
                        <span
                            class="badge"
                            :class="transaction.status === 'active'
                                ? 'text-bg-success'
                                : 'text-bg-secondary'"
                        >
                            {{
                                transaction.status === "active"
                                    ? "Ativa"
                                    : "Cancelada"
                            }}
                        </span>
                    </td>
                </tr>

                <tr v-if="reportData.transactions.length === 0">
                    <td colspan="6" class="text-center text-muted py-4">
                        Nenhuma transação encontrada para estes filtros.
                    </td>
                </tr>
            </tbody>
        </table>
    </div>
</div>
                        </div>

                        <hr class="my-4">

                        <div class="row g-3">

                            <div class="col-md-6">

                                <div class="report-option border rounded-3 p-4 h-100">

                                    <div class="d-flex align-items-center gap-3 mb-3">

                                        <div class="report-icon text-danger">

                                            <i class="bi bi-file-earmark-pdf"></i>

                                        </div>

                                        <div>

                                            <h6 class="fw-bold mb-1">
                                                Relatório PDF
                                            </h6>

                                            <small
                                                class="text-muted"
                                            >
                                                Documento para
                                                impressão
                                            </small>

                                        </div>

                                    </div>

                                    <button type="button" class="btn btn-danger" @click="downloadPdf">
                                   <i class="bi bi-file-earmark-pdf me-2"></i>
                                       PDF
                                    </button>

                                </div>

                            </div>

                            <div class="col-md-6">

                                <div class="report-option border rounded-3 p-4 h-100">

                                    <div class="d-flex align-items-center gap-3 mb-3">

                                        <div class="report-icon text-success">

                                            <i class="bi bi-file-earmark-excel"></i>

                                        </div>

                                        <div>

                                            <h6 class="fw-bold mb-1">
                                                Relatório Excel
                                            </h6>

                                            <small
                                                class="text-muted"
                                            >
                                                Exportação de
                                                dados
                                            </small>

                                        </div>

                                    </div>

                                   <button type="button" class="btn btn-success" @click="downloadExcel">
                                <i class="bi bi-file-earmark-excel me-2"></i>
                                Excel
                             </button>

                                </div>

                            </div>

                        </div>

                    </div>

                    <div class="modal-footer">

                        <button type="button" class="btn btn-light" data-bs-dismiss="modal">
                            Fechar
                        </button>

                    </div>

                </div>

            </div>

        </div>

        <!-- ====================================================== -->
        <!-- EDITAR CONTA -->
        <!-- ====================================================== -->

        <div ref="editModalElement" class="modal fade" tabindex="-1">

            <div class="modal-dialog modal-dialog-centered">

                <div class="modal-content border-0">

                    <form @submit.prevent="updateAccount">

                        <div class="modal-header">

                            <h5 class="modal-title">

                                <i class="bi bi-pencil-square me-2"></i>

                                Editar Conta

                            </h5>

                            <button type="button" class="btn-close" data-bs-dismiss="modal"></button>

                        </div>

                        <div class="modal-body">

                            <label class="form-label">

                                Nome da Conta *

                            </label>

                            <input v-model="accountForm.name" type="text" class="form-control" required>

                        </div>

                        <div class="modal-footer">

                            <button type="button" class="btn btn-light" data-bs-dismiss="modal">
                                Cancelar
                            </button>

                            <button class="btn btn-primary" type="submit">

                                <i class="bi bi-check-circle me-2"></i>

                                Guardar

                            </button>

                        </div>

                    </form>

                </div>

            </div>

        </div>

        <!-- ====================================================== -->
        <!-- ELIMINAR CONTA -->
        <!-- ====================================================== -->

        <div ref="deleteModalElement" class="modal fade" tabindex="-1">

            <div class="modal-dialog modal-dialog-centered">

                <div class="modal-content border-0">

                    <div class="modal-header">

                        <h5 class="modal-title text-danger">

                            <i class="bi bi-trash me-2"></i>

                            Eliminar Conta

                        </h5>

                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>

                    </div>

                    <div class="modal-body">

                        <div class="alert alert-warning mb-0">

                            Deseja realmente eliminar
                            a conta

                            <strong>
                                {{
                                    selectedAccount?.name
                                }}
                            </strong>

                            ?

                        </div>

                    </div>

                    <div class="modal-footer">

                        <button class="btn btn-light" data-bs-dismiss="modal">
                            Cancelar
                        </button>

                        <button class="btn btn-danger" @click="deleteAccount">

                            <i class="bi bi-trash me-2"></i>

                            Confirmar

                        </button>

                    </div>

                </div>

            </div>

        </div>

        <!-- ====================================================== -->
        <!-- CANCELAR TRANSAÇÃO -->
        <!-- ====================================================== -->

        <div ref="cancelTransactionModalElement" class="modal fade" tabindex="-1">

            <div class="modal-dialog modal-dialog-centered">

                <div class="modal-content border-0">

                    <div class="modal-header">

                        <h5 class="modal-title text-danger">

                            <i class="bi bi-ban me-2"></i>

                            Cancelar Transação

                        </h5>

                        <button type="button" class="btn-close" data-bs-dismiss="modal"></button>

                    </div>

                    <div class="modal-body">

                        <div class="alert alert-warning mb-0">

                            Deseja cancelar a transação

                            <strong>
                                {{
                                    selectedTransaction
                                        ?.description
                                }}
                            </strong>

                            ?

                        </div>

                    </div>

                    <div class="modal-footer">

                        <button class="btn btn-light" data-bs-dismiss="modal">
                            Não
                        </button>

                        <button class="btn btn-danger" @click="cancelTransaction">

                            <i class="bi bi-ban me-2"></i>

                            Confirmar

                        </button>

                    </div>

                </div>

            </div>

        </div>

    </div>

</template>

<style scoped>

.stat-card {
    position: relative;
    overflow: hidden;

    transition:
        transform .2s ease,
        box-shadow .2s ease;
}

.stat-card:hover {

    transform:
        translateY(-3px);

}

.stat-icon {

    width: 52px;
    height: 52px;

    border-radius: 14px;

    display: flex;

    align-items: center;

    justify-content: center;

    font-size: 24px;

}

.card-accent {

    position: absolute;

    left: 0;
    bottom: 0;

    height: 4px;

    width: 100%;

}

.account-icon {

    width: 38px;
    height: 38px;

    display: flex;

    align-items: center;

    justify-content: center;

    border-radius: 10px;

    background:
        rgba(
            13,
            110,
            253,
            .1
        );

    color:
        #0d6efd;

}

.report-icon {

    font-size: 34px;

}

.report-option {

    transition:
        transform
        .2s ease,
        box-shadow
        .2s ease;

}

.report-option:hover {

    transform:
        translateY(-2px);

    box-shadow:
        0
        5px
        18px
        rgba(
            0,
            0,
            0,
            .08
        );

}

.table th {

    font-size: 12px;

    text-transform: uppercase;

    color:
        #6c757d;

    white-space: nowrap;

}

.table td {

    vertical-align: middle;

}

@media (
    max-width: 767px
) {

    .stat-card h4 {

        font-size: 18px;

    }

}

</style>
