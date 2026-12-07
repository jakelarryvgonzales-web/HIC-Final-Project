// Inventory and stock-transaction data operations.
(function() {
    let listData = JSON.parse(localStorage.getItem("inventoryItems") || "[]");
    if (!Array.isArray(listData)) listData = [];

    let totalStockValue = Number(localStorage.getItem("totalStockValue") || "0");
    const LOW_STOCK_THRESHOLD = 5;

    function saveInventory() {
        localStorage.setItem("inventoryItems", JSON.stringify(listData));
        localStorage.setItem("totalStockValue", String(totalStockValue));
    }

    function getTransactions() {
        const transactions = JSON.parse(localStorage.getItem("stockTransactions") || "[]");
        return Array.isArray(transactions) ? transactions : [];
    }

    function saveTransaction(item, transactionType, quantity) {
        const transactions = getTransactions();
        transactions.unshift({
            sku: item.sku,
            productName: item.name,
            transactionType: transactionType,
            quantity: quantity,
            currentStock: item.quantity,
            status: getStockStatus(Number(item.quantity))
        });
        localStorage.setItem("stockTransactions", JSON.stringify(transactions));
    }

    function generateSku() {
        const existingSkus = new Set(listData
            .filter(function(item) {
                return item && typeof item === "object" && item.sku;
            })
            .map(function(item) {
                return item.sku;
            }));
        let sequence = Number.parseInt(localStorage.getItem("inventorySkuSequence") || "1", 10);
        if (Number.isNaN(sequence) || sequence < 1) sequence = 1;

        let sku;
        do {
            sku = `SKU-${String(sequence).padStart(4, "0")}`;
            sequence += 1;
        } while (existingSkus.has(sku));

        localStorage.setItem("inventorySkuSequence", String(sequence));
        return sku;
    }

    function getStockStatus(quantity) {
        if (quantity <= 0) return "Out of Stock";
        if (quantity <= LOW_STOCK_THRESHOLD) return "Low Stock";
        return "In Stock";
    }

    let inventoryChanged = false;
    listData.forEach(function(item) {
        if (item && typeof item === "object" && !item.sku) {
            item.sku = generateSku();
            inventoryChanged = true;
        }
    });
    if (inventoryChanged) saveInventory();

    function addProduct(productData) {
        const name = String(productData.name || "").trim();
        const rawQuantity = String(productData.quantity ?? "").trim();
        const rawPrice = String(productData.price ?? "").trim();
        const supplier = String(productData.supplier || "").trim();
        const quantity = Number(rawQuantity);
        const price = Number(rawPrice);

        if (!name || !rawQuantity || !rawPrice || !supplier) {
            return { success: false, message: "Complete all product fields." };
        }
        if (!Number.isFinite(quantity) || !Number.isFinite(price) || quantity < 0 || price < 0) {
            return { success: false, message: "Quantity and price must be valid non-negative numbers." };
        }

        const item = {
            sku: generateSku(),
            name: name,
            quantity: quantity,
            price: price,
            supplier: supplier,
            value: quantity * price
        };
        listData.push(item);
        totalStockValue += item.value;
        saveInventory();

        if (quantity > 0) {
            saveTransaction(item, "Stock In", quantity);
        }

        return { success: true, message: "Product added.", item: item };
    }

    function recordStockMovement(sku, type, rawQuantity) {
        const quantity = Number(rawQuantity);
        const item = listData.find(function(entry) {
            return entry && typeof entry === "object" && entry.sku === sku;
        });

        if (!item) {
            return { success: false, message: "Select an inventory item first." };
        }
        if (String(rawQuantity).trim() === "" || !Number.isFinite(quantity) || quantity <= 0) {
            return { success: false, message: "Enter a quantity greater than zero." };
        }
        if (type !== "in" && type !== "out") {
            return { success: false, message: "Choose Stock In or Stock Out." };
        }

        const currentStock = Number(item.quantity);
        if (!Number.isFinite(currentStock) || currentStock < 0) {
            return { success: false, message: "This item has an invalid stock quantity." };
        }
        if (type === "out" && quantity > currentStock) {
            return { success: false, message: `Not enough stock. Current stock: ${currentStock}.` };
        }

        item.quantity = type === "in" ? currentStock + quantity : currentStock - quantity;
        item.value = item.quantity * Number(item.price || 0);
        totalStockValue = listData.reduce(function(total, entry) {
            if (!entry || typeof entry !== "object") return total;
            return total + Number(entry.quantity || 0) * Number(entry.price || 0);
        }, 0);

        const transactionType = type === "in" ? "Stock In" : "Stock Out";
        saveInventory();
        saveTransaction(item, transactionType, quantity);

        return { success: true, message: `${transactionType} recorded successfully.` };
    }

    function deleteTransaction(index) {
        const transactions = getTransactions();
        if (!Number.isInteger(index) || index < 0 || index >= transactions.length) {
            return { success: false, message: "That log entry no longer exists." };
        }
        transactions.splice(index, 1);
        localStorage.setItem("stockTransactions", JSON.stringify(transactions));
        return { success: true, message: "Log entry deleted." };
    }

    function updateTransaction(index, changes) {
        const transactions = getTransactions();
        if (!Number.isInteger(index) || index < 0 || index >= transactions.length) {
            return { success: false, message: "That log entry no longer exists." };
        }

        const type = changes.transactionType;
        const rawQuantity = String(changes.quantity ?? "").trim();
        const rawStock = String(changes.currentStock ?? "").trim();
        const quantity = Number(rawQuantity);
        const currentStock = Number(rawStock);

        if (type !== "Stock In" && type !== "Stock Out") {
            return { success: false, message: "Choose Stock In or Stock Out." };
        }
        if (rawQuantity === "" || !Number.isFinite(quantity) || quantity <= 0) {
            return { success: false, message: "Quantity must be greater than zero." };
        }
        if (rawStock === "" || !Number.isFinite(currentStock) || currentStock < 0) {
            return { success: false, message: "Current stock must be zero or more." };
        }

        transactions[index].transactionType = type;
        transactions[index].quantity = quantity;
        transactions[index].currentStock = currentStock;
        transactions[index].status = getStockStatus(currentStock);
        localStorage.setItem("stockTransactions", JSON.stringify(transactions));
        return { success: true, message: "Log entry updated." };
    }

    // Rename a supplier on every product that uses it. Pass "" as newName to clear it.
    function reassignSupplier(oldName, newName) {
        const oldKey = String(oldName || "").trim().toLowerCase();
        let changed = false;
        listData.forEach(function(item) {
            if (!item || typeof item !== "object") return;
            if (String(item.supplier || "").trim().toLowerCase() === oldKey) {
                item.supplier = newName;
                changed = true;
            }
        });
        if (changed) saveInventory();
    }

    function clearInventory() {
        listData = [];
        totalStockValue = 0;
        localStorage.removeItem("inventoryItems");
        localStorage.removeItem("totalStockValue");
    }

    window.inventoryStore = {
        addProduct: addProduct,
        clearInventory: clearInventory,
        getItems: function() {
            return listData;
        },
        getStockStatus: getStockStatus,
        getTotalStockValue: function() {
            return totalStockValue;
        },
        getTransactions: getTransactions,
        recordStockMovement: recordStockMovement,
        deleteTransaction: deleteTransaction,
        updateTransaction: updateTransaction,
        reassignSupplier: reassignSupplier
    };
})();

//SUPPLIERS SECTION function is to add supplier in database
(function() {
    let suppliersData = JSON.parse(localStorage.getItem("suppliersList") || "[]");
    if (!Array.isArray(suppliersData)) suppliersData = [];

    const supplier = document.getElementById("supName");
    const contactNum = document.getElementById("supContact");
    const leadDaysInput = document.getElementById("supLeadDays");
    const addSupplierBtn = document.getElementById("addSupplierBtn");
    const supplierTableBody = document.querySelector("#supplierTable tbody");
    const totalSuppliersEl = document.getElementById("totalSuppliers");
    const restockNeededEl = document.getElementById("restockNeeded");
    const supplierMessageEl = document.getElementById("supplierMessage");

    let editingKey = null; // lowercase name of the supplier row being edited

    function setMessage(text) {
        if (supplierMessageEl) supplierMessageEl.textContent = text;
    }

    function saveSuppliersToDatabase() {
        localStorage.setItem("suppliersList", JSON.stringify(suppliersData));
    }

    function addSupplier() {
        if (!supplier || !contactNum || !leadDaysInput) return;

        const name = supplier.value.trim();
        const contact = contactNum.value.trim();
        const rawLead = leadDaysInput.value.trim();

        if (name === "") {
            setMessage("Enter a supplier name.");
            return;
        }

        const leadDays = rawLead === "" ? 0 : Number(rawLead);
        if (Number.isNaN(leadDays) || leadDays < 0) {
            setMessage("Lead time must be 0 or more days.");
            return;
        }

        const existingIndex = suppliersData.findIndex(
            (s) => s.name.toLowerCase() === name.toLowerCase()
        );

        if (existingIndex !== -1) {
            suppliersData[existingIndex].contact = contact || suppliersData[existingIndex].contact;
            suppliersData[existingIndex].leadDays = leadDays;
            setMessage("Supplier updated.");
        } else {
            suppliersData.push({
                name: name,
                contact: contact || "-",
                leadDays: leadDays
            });
            setMessage("Supplier saved.");
        }

        saveSuppliersToDatabase();
        renderSuppliersPage();

        supplier.value = "";
        contactNum.value = "";
        leadDaysInput.value = "";
    }

    function getCombinedSuppliers() {
        const map = new Map();
        const items = window.inventoryStore ? window.inventoryStore.getItems() : [];

        suppliersData.forEach((sup) => {
            map.set(sup.name.toLowerCase(), {
                key: sup.name.toLowerCase(),
                name: sup.name,
                contact: sup.contact || "-",
                leadDays: Number(sup.leadDays) || 0,
                productCount: 0,
                alertCount: 0
            });
        });

        items.forEach((item) => {
            if (!item || typeof item !== "object" || !item.supplier) return;
            const cleanName = String(item.supplier).trim();
            if (!cleanName) return;

            const key = cleanName.toLowerCase();
            if (!map.has(key)) {
                map.set(key, {
                    key: key,
                    name: cleanName,
                    contact: "-",
                    leadDays: 0,
                    productCount: 0,
                    alertCount: 0
                });
            }
            const entry = map.get(key);
            entry.productCount += 1;

            const qty = Number(item.quantity);
            const status = window.inventoryStore ? window.inventoryStore.getStockStatus(qty) : "";
            if (!Number.isNaN(qty) && (status === "Low Stock" || status === "Out of Stock")) {
                entry.alertCount += 1;
            }
        });

        return Array.from(map.values());
    }

    function makeButton(label, action, key, extraClass) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "rowBtn" + (extraClass ? " " + extraClass : "");
        btn.textContent = label;
        btn.dataset.action = action;
        btn.dataset.key = key;
        return btn;
    }

    function makeInput(className, type, value, placeholder) {
        const input = document.createElement("input");
        input.type = type;
        input.className = className;
        input.value = value;
        if (placeholder) input.placeholder = placeholder;
        if (type === "number") input.min = "0";
        return input;
    }

    function makeCell(content) {
        const td = document.createElement("td");
        if (content instanceof Node) {
            td.appendChild(content);
        } else {
            td.textContent = content;
        }
        return td;
    }

    function renderSuppliersPage() {
        const combined = getCombinedSuppliers();

        if (totalSuppliersEl) {
            totalSuppliersEl.textContent = combined.length;
        }

        if (restockNeededEl) {
            const totalAlerts = combined.reduce((sum, sup) => sum + sup.alertCount, 0);
            restockNeededEl.textContent = totalAlerts;
        }

        if (!supplierTableBody) return;

        supplierTableBody.innerHTML = "";

        if (combined.length === 0) {
            const row = document.createElement("tr");
            const cell = document.createElement("td");
            cell.colSpan = 6;
            cell.textContent = "No suppliers recorded yet. Save one above to get started.";
            row.appendChild(cell);
            supplierTableBody.appendChild(row);
            return;
        }

        let nameInputToFocus = null;

        combined.forEach((sup) => {
            const row = document.createElement("tr");
            const actions = document.createElement("div");

            if (sup.key === editingKey) {
                const nameField = makeInput("editName", "text", sup.name, "Supplier name");
                nameInputToFocus = nameField;
                row.appendChild(makeCell(nameField));
                row.appendChild(makeCell(makeInput("editContact", "text", sup.contact === "-" ? "" : sup.contact, "Contact / Phone")));
                row.appendChild(makeCell(makeInput("editLead", "number", String(sup.leadDays), "Days")));
                row.appendChild(makeCell(sup.productCount));
                row.appendChild(makeCell(sup.alertCount));
                actions.appendChild(makeButton("Save", "save", sup.key));
                actions.appendChild(makeButton("Cancel", "cancel", sup.key));
            } else {
                const leadLabel = sup.leadDays === 1 ? "1 day" : `${sup.leadDays} days`;
                [sup.name, sup.contact, leadLabel, sup.productCount, sup.alertCount].forEach((val) => {
                    row.appendChild(makeCell(val));
                });
                actions.appendChild(makeButton("Edit", "edit", sup.key));
                actions.appendChild(makeButton("Delete", "delete", sup.key, "danger"));
            }

            const actionCell = makeCell(actions);
            actionCell.className = "actionsCell";
            row.appendChild(actionCell);
            supplierTableBody.appendChild(row);
        });

        if (nameInputToFocus) nameInputToFocus.focus();
    }

    function saveEdit(oldKey, row) {
        const newName = row.querySelector(".editName").value.trim();
        const newContact = row.querySelector(".editContact").value.trim();
        const rawLead = row.querySelector(".editLead").value.trim();

        if (newName === "") {
            setMessage("Supplier name can't be empty.");
            return;
        }

        const leadDays = rawLead === "" ? 0 : Number(rawLead);
        if (!Number.isFinite(leadDays) || leadDays < 0) {
            setMessage("Lead time must be 0 or more days.");
            return;
        }

        const newKey = newName.toLowerCase();
        if (newKey !== oldKey && getCombinedSuppliers().some((s) => s.key === newKey)) {
            setMessage("A supplier with that name already exists.");
            return;
        }

        const record = { name: newName, contact: newContact || "-", leadDays: leadDays };
        const index = suppliersData.findIndex((s) => s.name.toLowerCase() === oldKey);
        if (index !== -1) {
            suppliersData[index] = record;
        } else {
            // supplier came from a product, so it is not saved yet
            suppliersData.push(record);
        }
        saveSuppliersToDatabase();

        // keep product records in sync with the new supplier name
        if (window.inventoryStore) window.inventoryStore.reassignSupplier(oldKey, newName);

        editingKey = null;
        renderSuppliersPage();
        setMessage("Supplier updated.");
    }

    function deleteSupplier(key) {
        const sup = getCombinedSuppliers().find((s) => s.key === key);
        if (!sup) return;

        let question = `Delete supplier "${sup.name}"?`;
        if (sup.productCount > 0) {
            question += `\n\n${sup.productCount} product(s) use this supplier. They stay in your inventory, but their supplier will be cleared.`;
        }
        if (!window.confirm(question)) return;

        suppliersData = suppliersData.filter((s) => s.name.toLowerCase() !== key);
        saveSuppliersToDatabase();
        if (window.inventoryStore) window.inventoryStore.reassignSupplier(key, "");

        if (editingKey === key) editingKey = null;
        renderSuppliersPage();
        setMessage(`Deleted supplier "${sup.name}".`);
    }

    if (supplierTableBody) {
        supplierTableBody.addEventListener("click", function(event) {
            const btn = event.target.closest("button[data-action]");
            if (!btn) return;

            const action = btn.dataset.action;
            const key = btn.dataset.key;

            if (action === "edit") {
                editingKey = key;
                setMessage("");
                renderSuppliersPage();
            } else if (action === "cancel") {
                editingKey = null;
                setMessage("");
                renderSuppliersPage();
            } else if (action === "save") {
                saveEdit(key, btn.closest("tr"));
            } else if (action === "delete") {
                deleteSupplier(key);
            }
        });
    }

    if (addSupplierBtn) {
        addSupplierBtn.addEventListener("click", addSupplier);
    }

    renderSuppliersPage();

    window.renderSuppliersPage = renderSuppliersPage;
})();
