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
        recordStockMovement: recordStockMovement
    };
})();

//SUPPLIERS SECTION function is to add supplier in database
(function() {


let suppliersData =JSON.parse(localStorage.getItem("suppliersList") || "[]");

const supplier = document.getElementById("supName");
const contactNum = document.getElementById("supContact");
const leadDaysInput = document.getElementById("supLeadDays");
const addSupplierBtn = document.getElementById("addSupplierBtn");
const supplierTableBody = document.querySelector("#supplierTable tbody");
const totalSuppliersEl = document.getElementById("totalSuppliers");
const restockNeededEl = document.getElementById("restockNeeded");

function saveSuppliersToDatabase() {
    localStorage.setItem("suppliersList", JSON.stringify(suppliersData));
}

function addSupplier() {
    if(!supplier || !contactNum || !leadDaysInput ) return;

    const name = supplier.value.trim();
    const contact = contactNum.value.trim();
    const rawLead = leadDaysInput.value.trim();

    if(name === "") return;

    const leadDays = rawLead === "" ? 0 : Number(rawLead);
    if(Number.isNaN(leadDays) || leadDays < 0) return;

    const existingIndex = suppliersData.findIndex(
        (s) => s.name.toLowerCase() === name.toLowerCase()
    );

    if (existingIndex !== -1) {
        suppliersData[existingIndex].contact = contact || suppliersData[existingIndex].contact;
        suppliersData[existingIndex].leadDays = leadDays;
    } else {
        suppliersData.push({
            name: name,
            contact: contact || "-",
            leadDays: leadDays
        });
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
            name: sup.name,
            contact: sup.contact || "-",
            leadDays: Number(sup.leadDays) || 0,
            productCount: 0,
            alertCount: 0
        });
    });

    items.forEach((item) => {
        if(!item || typeof item !== "object" || !item.supplier) return;
        const cleanName = String(item.supplier).trim();
        if(!cleanName) return;

        const key = cleanName.toLowerCase();
        if (!map.has(key)) {
            map.set(key, {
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
        cell.colSpan = 5;
        cell.textContent = "No suppliers recorded yet.";
        row.appendChild(cell);
        supplierTableBody.appendChild(row);
        return;
    }

    combined.forEach((sup) => {
        const row = document.createElement("tr");
        const leadLabel = sup.leadDays === 1 ? "1 day" : `${sup.leadDays} days`;
        const cells = [sup.name, sup.contact, leadLabel, sup.productCount, sup.alertCount];

        cells.forEach((val) => {
            const td = document.createElement("td");
            td.textContent = val;
            row.appendChild(td);
        });

        supplierTableBody.appendChild(row);
    });
}

if (addSupplierBtn) {
    addSupplierBtn.addEventListener("click", addSupplier);
}

renderSuppliersPage();

window.renderSuppliersPage = renderSuppliersPage;
})();
