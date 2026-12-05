// Expands the side navigation drawer and shifts main dashboard sections to the right.
function openNav() {
    const sideNav = document.getElementById("sideNav");
    const mainEl = document.getElementById("main");
    const headerEl = document.getElementById("dashboardHeader");
    const statEl = document.getElementById("employeeStat");

    if (sideNav) sideNav.style.width = "200px";
    if (mainEl) mainEl.style.marginLeft = "300px";
    if (headerEl) headerEl.style.marginLeft = "300px";
    if (statEl) statEl.style.marginLeft = "300px";
}

// Collapses the side navigation drawer and resets dashboard layout margins.
function closeNav() {
    const sideNav = document.getElementById("sideNav");
    const mainEl = document.getElementById("main");
    const headerEl = document.getElementById("dashboardHeader");
    const statEl = document.getElementById("employeeStat");

    if (sideNav) sideNav.style.width = "0px";
    if (mainEl) mainEl.style.marginLeft = "250px";
    if (headerEl) headerEl.style.marginLeft = "250px";
    if (statEl) statEl.style.marginLeft = "250px";
}

let listData = JSON.parse(localStorage.getItem("inventoryItems") || "[]");
let totalStockValue = Number(localStorage.getItem("totalStockValue") || "0");
let productValue = 0;

const nameInput = document.getElementById("addInventory");
const quantityInput = document.getElementById("itemQuantity");
const priceInput = document.getElementById("priceInventory");
const productButton = document.getElementById("productInput");
const supplierInput = document.getElementById("supplierName");
const itemList = document.getElementById("itemlist");
const display = document.getElementById("totalProd");
const totalStockEl = document.getElementById("totalStock");
const dashboardTableBody = document.querySelector("#employeeStat tbody");

// Renders saved inventory items into the list container if present on the page.
function renderList() {
    if (!itemList) return;
    itemList.innerHTML = "";
    listData.forEach(function(item) {
        const listItem = document.createElement("li");
        if (typeof item === "string") {
            listItem.innerText = item;
        } else {
            listItem.innerText = `${item.name} - Qty: ${item.quantity} - Price: ${item.price} - Value: ${item.value}`;
        }
        itemList.appendChild(listItem);
    });
}

// Updates the total product count display based on the length of listData.
function renderTotalProducts() {
    if (!display) return;
    display.textContent = listData.length;
}

// Updates the total stock value display using the running totalStockValue.
function renderTotalStockValue() {
    if (!totalStockEl) return;
    totalStockEl.textContent = totalStockValue;
}

// Populates the dashboard table rows from listData, or shows an empty-state message.
function renderDashboardTable() {
    if (!dashboardTableBody) return;

    dashboardTableBody.innerHTML = "";

    if (listData.length === 0) {
        const row = document.createElement("tr");
        const cell = document.createElement("td");
        cell.colSpan = 4;
        cell.textContent = "No inventory items yet.";
        row.appendChild(cell);
        dashboardTableBody.appendChild(row);
        return;
    }

    listData.forEach(function(item, index) {
        const row = document.createElement("tr");
        const values = typeof item === "string"
            ? [item, "", "", ""]
            : [
                item.name || "",
                item.quantity ?? "",
                item.price ?? "",
                item.supplier || "—"
            ];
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

const LOW_STOCK_THRESHOLD = 5;
const lowStockEl = document.getElementById("lowStock");
const outOfStockEl = document.getElementById("outOfStock");

// Counts low-stock and out-of-stock items from listData and updates their dashboard cards.
function renderStockAlerts() {
    let lowStockCount = 0;
    let outOfStockCount = 0;

    listData.forEach(function(item) {
        if (!item || typeof item !== "object") return;
        const qty = Number(item.quantity);
        if (Number.isNaN(qty)) return;

        if (qty === 0) {
            outOfStockCount += 1;
        } else if (qty > 0 && qty <= LOW_STOCK_THRESHOLD) {
            lowStockCount += 1;
        }
    });

    if (lowStockEl) {
        lowStockEl.textContent = lowStockCount;
    }

    if (outOfStockEl) {
        outOfStockEl.textContent = outOfStockCount;
    }
}

// Saves listData and totalStockValue into browser localStorage for persistence across pages.
function saveToDatabase() {
    localStorage.setItem("inventoryItems", JSON.stringify(listData));
    localStorage.setItem("totalStockValue", String(totalStockValue));
}

// Validates product inputs, computes stock value, stores the new item, refreshes UI, and clears fields.
function addProduct() {
    if (!nameInput || !quantityInput || !priceInput || !supplierInput) return;

    const productName = nameInput.value.trim();
    const rawQty = quantityInput.value.trim();
    const rawPrice = priceInput.value.trim();
    const supplierName = supplierInput.value.trim();

    if (productName === "" || rawQty === "" || rawPrice === "" || supplierName === "") return;

    const qty = Number(rawQty);
    const price = Number(rawPrice);

    if (Number.isNaN(qty) || Number.isNaN(price) || qty < 0 || price < 0) return;

    productValue = qty * price;
    totalStockValue += productValue;

    listData.push({
        name: productName,
        quantity: qty,
        price: price,
        supplier: supplierName,
        value: productValue,
    });

    renderList();
    renderTotalProducts();
    renderTotalStockValue();
    renderStockAlerts();
    renderDashboardTable();
    saveToDatabase();

    nameInput.value = "";
    quantityInput.value = "";
    priceInput.value = "";
    supplierInput.value = "";
}

// Resets inventory state and localStorage, then re-renders all dashboard views to zero/empty.
function clearItems() {
    listData = [];
    totalStockValue = 0;
    productValue = 0;
    localStorage.removeItem("inventoryItems");
    localStorage.removeItem("totalStockValue");
    renderList();
    renderTotalProducts();
    renderTotalStockValue();
    renderStockAlerts();
    renderDashboardTable();
}

if (productButton) {
    productButton.addEventListener("click", addProduct);
}

if (nameInput) {
    nameInput.addEventListener("keydown", function(event) {
        if (event.key === "Enter") {
            event.preventDefault();
            addProduct();
        }
    });
}

renderList();
renderTotalProducts();
renderTotalStockValue();
renderStockAlerts();
renderDashboardTable();