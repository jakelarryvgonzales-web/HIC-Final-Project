// Page rendering and browser interactions.
(function() {
    const inventoryStore = window.inventoryStore;
    const sideNav = document.getElementById("sideNav");
    const mainEl = document.getElementById("main");
    const headerEl = document.getElementById("dashboardHeader");
    const statEl = document.querySelector(".employeeStat");

    const nameInput = document.getElementById("addInventory");
    const quantityInput = document.getElementById("itemQuantity");
    const priceInput = document.getElementById("priceInventory");
    const supplierInput = document.getElementById("supplierName");
    const productButton = document.getElementById("productInput");
    const stockMovementItem = document.getElementById("stockMovementItem");
    const stockMovementType = document.getElementById("stockMovementType");
    const stockMovementQuantity = document.getElementById("stockMovementQuantity");
    const recordStockMovementButton = document.getElementById("recordStockMovement");
    const stockMovementMessage = document.getElementById("stockMovementMessage");
    const inventoryMessage = document.getElementById("inventoryMessage");
    const itemList = document.getElementById("itemlist");
    const totalProductsEl = document.getElementById("totalProd");
    const totalStockEl = document.getElementById("totalStock");
    const lowStockEl = document.getElementById("lowStock");
    const outOfStockEl = document.getElementById("outOfStock");
    const dashboardTableBody = document.querySelector("#dashboardInventoryTable tbody");
    const stockTransactionRows = document.getElementById("stockTransactionRows");
    const logMessage = document.getElementById("logMessage");
    let editingTransactionIndex = null;

    function renderList(items) {
        if (!itemList) return;

        itemList.innerHTML = "";
        items.forEach(function(item) {
            const listItem = document.createElement("li");
            if (typeof item === "string") {
                listItem.textContent = item;
            } else {
                listItem.textContent = `${item.name} - Qty: ${item.quantity} - Price: ${item.price} - Value: ${item.value}`;
            }
            itemList.appendChild(listItem);
        });
    }

    function renderDashboardTable(items) {
        if (!dashboardTableBody) return;

        dashboardTableBody.innerHTML = "";
        if (items.length === 0) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");
            cell.colSpan = 4;
            cell.textContent = "No inventory items yet.";
            row.appendChild(cell);
            dashboardTableBody.appendChild(row);
            return;
        }

        items.forEach(function(item, index) {
            const row = document.createElement("tr");
            const values = typeof item === "string"
                ? [item, "", "", ""]
                : [item.name || "", item.quantity ?? "", item.price ?? "", item.supplier || "—"];
            const cellIds = ["prod", "quantity", "price", "supplier"];

            values.forEach(function(value, cellIndex) {
                const cell = document.createElement("td");
                cell.textContent = value;
                if (index === 0) cell.id = cellIds[cellIndex];
                row.appendChild(cell);
            });
            dashboardTableBody.appendChild(row);
        });
    }

    function renderStockAlerts(items) {
        let lowStockCount = 0;
        let outOfStockCount = 0;

        items.forEach(function(item) {
            if (!item || typeof item !== "object") return;
            const quantity = Number(item.quantity);
            if (!Number.isFinite(quantity)) return;

            const status = inventoryStore.getStockStatus(quantity);
            if (status === "Out of Stock") outOfStockCount += 1;
            if (status === "Low Stock") lowStockCount += 1;
        });

        if (lowStockEl) lowStockEl.textContent = lowStockCount;
        if (outOfStockEl) outOfStockEl.textContent = outOfStockCount;
    }

    function renderStockMovementOptions(items) {
        if (!stockMovementItem) return;

        stockMovementItem.innerHTML = '<option value="">Select an item</option>';
        items.forEach(function(item) {
            if (!item || typeof item !== "object" || !item.sku) return;

            const option = document.createElement("option");
            option.value = item.sku;
            option.textContent = `${item.sku} — ${item.name} (stock: ${item.quantity})`;
            stockMovementItem.appendChild(option);
        });
    }

    function getProductName(transaction) {
        if (transaction.productName) return transaction.productName;
        // older log entries were saved before names were stored, so look the SKU up
        const item = inventoryStore.getItems().find(function(entry) {
            return entry && typeof entry === "object" && entry.sku === transaction.sku;
        });
        return item ? item.name : "—";
    }

    function makeCell(content) {
        const cell = document.createElement("td");
        if (content instanceof Node) {
            cell.appendChild(content);
        } else {
            cell.textContent = content;
        }
        return cell;
    }

    function makeRowButton(label, action, index, extraClass) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "rowBtn" + (extraClass ? " " + extraClass : "");
        btn.textContent = label;
        btn.dataset.action = action;
        btn.dataset.index = String(index);
        return btn;
    }

    function renderStockTransactions() {
        if (!stockTransactionRows) return;

        const transactions = inventoryStore.getTransactions();
        stockTransactionRows.innerHTML = "";
        if (transactions.length === 0) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");
            cell.colSpan = 7;
            cell.textContent = "No stock transactions recorded yet.";
            row.appendChild(cell);
            stockTransactionRows.appendChild(row);
            return;
        }

        transactions.forEach(function(transaction, index) {
            const row = document.createElement("tr");
            const actions = document.createElement("div");

            row.appendChild(makeCell(transaction.sku || ""));
            row.appendChild(makeCell(getProductName(transaction)));

            if (index === editingTransactionIndex) {
                const typeSelect = document.createElement("select");
                typeSelect.className = "editType";
                typeSelect.setAttribute("aria-label", "Transaction type");
                ["Stock In", "Stock Out"].forEach(function(label) {
                    const option = document.createElement("option");
                    option.value = label;
                    option.textContent = label;
                    typeSelect.appendChild(option);
                });
                typeSelect.value = transaction.transactionType === "Stock Out" ? "Stock Out" : "Stock In";

                const qtyInput = document.createElement("input");
                qtyInput.type = "number";
                qtyInput.className = "editQty";
                qtyInput.min = "0.01";
                qtyInput.step = "any";
                qtyInput.value = transaction.quantity ?? "";

                const stockInput = document.createElement("input");
                stockInput.type = "number";
                stockInput.className = "editStock";
                stockInput.min = "0";
                stockInput.step = "any";
                stockInput.value = transaction.currentStock ?? "";

                row.appendChild(makeCell(typeSelect));
                row.appendChild(makeCell(qtyInput));
                row.appendChild(makeCell(stockInput));
                row.appendChild(makeCell(transaction.status || ""));
                actions.appendChild(makeRowButton("Save", "save", index));
                actions.appendChild(makeRowButton("Cancel", "cancel", index));
            } else {
                row.appendChild(makeCell(transaction.transactionType || ""));
                row.appendChild(makeCell(transaction.quantity ?? ""));
                row.appendChild(makeCell(transaction.currentStock ?? ""));
                row.appendChild(makeCell(transaction.status || ""));
                actions.appendChild(makeRowButton("Edit", "edit", index));
                actions.appendChild(makeRowButton("Delete", "delete", index, "danger"));
            }

            const actionCell = makeCell(actions);
            actionCell.className = "actionsCell";
            row.appendChild(actionCell);
            stockTransactionRows.appendChild(row);
        });
    }

    function setLogMessage(text) {
        if (logMessage) logMessage.textContent = text;
    }

    function handleLogAction(event) {
        const btn = event.target.closest("button[data-action]");
        if (!btn) return;

        const action = btn.dataset.action;
        const index = Number(btn.dataset.index);

        if (action === "edit") {
            editingTransactionIndex = index;
            setLogMessage("");
            renderStockTransactions();
        } else if (action === "cancel") {
            editingTransactionIndex = null;
            setLogMessage("");
            renderStockTransactions();
        } else if (action === "save") {
            const row = btn.closest("tr");
            const result = inventoryStore.updateTransaction(index, {
                transactionType: row.querySelector(".editType").value,
                quantity: row.querySelector(".editQty").value,
                currentStock: row.querySelector(".editStock").value
            });
            setLogMessage(result.message);
            if (!result.success) return;
            editingTransactionIndex = null;
            renderStockTransactions();
        } else if (action === "delete") {
            if (!window.confirm("Delete this log entry? This does not change your stock on hand.")) return;
            const result = inventoryStore.deleteTransaction(index);
            setLogMessage(result.message);
            editingTransactionIndex = null;
            renderStockTransactions();
        }
    }

    function refreshPageData() {
        const items = inventoryStore.getItems();
        if (totalProductsEl) totalProductsEl.textContent = items.length;
        if (totalStockEl) totalStockEl.textContent = inventoryStore.getTotalStockValue();

        renderList(items);
        renderDashboardTable(items);
        renderStockAlerts(items);
        renderStockMovementOptions(items);
        renderStockTransactions();
        if (typeof renderSuppliersPage === "function") {
            renderSuppliersPage();
        }
    }

    function showResult(element, result) {
        if (element) element.textContent = result.message;
    }

    function addProductFromForm() {
        if (!nameInput || !quantityInput || !priceInput || !supplierInput) return;

        const result = inventoryStore.addProduct({
            name: nameInput.value,
            quantity: quantityInput.value,
            price: priceInput.value,
            supplier: supplierInput.value
        });
        showResult(inventoryMessage, result);
        if (!result.success) return;

        nameInput.value = "";
        quantityInput.value = "";
        priceInput.value = "";
        supplierInput.value = "";
        refreshPageData();
    }

    function recordStockMovementFromForm() {
        if (!stockMovementItem || !stockMovementType || !stockMovementQuantity) return;

        const result = inventoryStore.recordStockMovement(
            stockMovementItem.value,
            stockMovementType.value,
            stockMovementQuantity.value
        );
        showResult(stockMovementMessage, result);
        if (!result.success) return;

        stockMovementQuantity.value = "";
        refreshPageData();
    }

    function openNav() {
        if (sideNav) sideNav.style.width = "200px";
        if (mainEl) mainEl.style.marginLeft = "300px";
        if (headerEl) headerEl.style.marginLeft = "300px";
        if (statEl) statEl.style.marginLeft = "300px";
    }

    function closeNav() {
        if (sideNav) sideNav.style.width = "0px";
        if (mainEl) mainEl.style.marginLeft = "250px";
        if (headerEl) headerEl.style.marginLeft = "250px";
        if (statEl) statEl.style.marginLeft = "250px";
    }

    window.openNav = openNav;
    window.closeNav = closeNav;
    window.clearItems = function() {
        inventoryStore.clearInventory();
        refreshPageData();
    };

    if (productButton) productButton.addEventListener("click", addProductFromForm);
    if (nameInput) {
        nameInput.addEventListener("keydown", function(event) {
            if (event.key === "Enter") {
                event.preventDefault();
                addProductFromForm();
            }
        });
    }
    if (stockTransactionRows) {
        stockTransactionRows.addEventListener("click", handleLogAction);
    }
    if (recordStockMovementButton) {
        recordStockMovementButton.addEventListener("click", recordStockMovementFromForm);
    }

    refreshPageData();
})();
