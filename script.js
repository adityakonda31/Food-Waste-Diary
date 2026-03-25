// 🔑 Authentication System
function registerUser(username, password) {
  let users = JSON.parse(localStorage.getItem("users")) || {};
  if (users[username]) {
    alert("Username already exists!");
    return false;
  }
  users[username] = password;
  localStorage.setItem("users", JSON.stringify(users));
  alert("Registration successful! Please login.");
  return true;
}

function loginUser(username, password) {
  let users = JSON.parse(localStorage.getItem("users")) || {};
  if (users[username] && users[username] === password) {
    localStorage.setItem("currentUser", username);
    return true;
  }
  return false;
}

function logout() {
  localStorage.removeItem("currentUser");
  document.getElementById("appSection").style.display = "none";
  document.getElementById("authSection").style.display = "block";
}

// Handle login form
document.getElementById("loginForm").addEventListener("submit", function(e){
  e.preventDefault();
  let user = document.getElementById("loginUser").value;
  let pass = document.getElementById("loginPass").value;
  if (loginUser(user, pass)) {
    document.getElementById("authSection").style.display = "none";
    document.getElementById("appSection").style.display = "block";
    displayEntries();
  } else {
    alert("Invalid credentials!");
  }
});

// Handle register form
document.getElementById("registerForm").addEventListener("submit", function(e){
  e.preventDefault();
  let user = document.getElementById("regUser").value;
  let pass = document.getElementById("regPass").value;
  registerUser(user, pass);
});

// 🔔 Notifications setup
if (Notification.permission !== "granted") {
  Notification.requestPermission();
}

function showNotification(message) {
  if (Notification.permission === "granted") {
    new Notification("Food Waste Diary", { body: message });
  }
}

// Utility: Get day of week
function getDayOfWeek(dateStr) {
  const days = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
  return days[new Date(dateStr).getDay()];
}

// Save entry
function saveEntry(foodItem, quantity, unit, reason, date) {
  let currentUser = localStorage.getItem("currentUser");
  if (!currentUser) return;
  let allEntries = JSON.parse(localStorage.getItem("wasteEntries")) || {};
  let entries = allEntries[currentUser] || [];
  entries.push({ foodItem, quantity, unit, reason, date, day: getDayOfWeek(date) });
  allEntries[currentUser] = entries;
  localStorage.setItem("wasteEntries", JSON.stringify(allEntries));
}

// Load entries
function loadEntries() {
  let currentUser = localStorage.getItem("currentUser");
  if (!currentUser) return [];
  let allEntries = JSON.parse(localStorage.getItem("wasteEntries")) || {};
  return allEntries[currentUser] || [];
}

// Display entries in table
function displayEntries() {
  let entries = loadEntries();
  let tbody = document.querySelector("#entriesTable tbody");
  tbody.innerHTML = "";
  entries.forEach((e, i) => {
    let row = `<tr>
      <td>${e.foodItem}</td>
      <td>${e.quantity} ${e.unit}</td>
      <td>${e.reason}</td>
      <td>${e.date}</td>
      <td>${e.day}</td>
      <td><button onclick="deleteEntry(${i})">Delete</button></td>
    </tr>`;
    tbody.innerHTML += row;
  });
  updateCharts(entries);
  generateTips(entries);
  checkWaste(entries); // 🔔 check notifications after updating
}

// Delete entry
function deleteEntry(index) {
  let currentUser = localStorage.getItem("currentUser");
  let allEntries = JSON.parse(localStorage.getItem("wasteEntries")) || {};
  let entries = allEntries[currentUser] || [];
  entries.splice(index, 1);
  allEntries[currentUser] = entries;
  localStorage.setItem("wasteEntries", JSON.stringify(allEntries));
  displayEntries();
}

// Form submit
document.getElementById("wasteForm").addEventListener("submit", function(e){
  e.preventDefault();
  let foodItem = document.getElementById("foodItem").value;
  let quantity = document.getElementById("quantity").value;
  let unit = document.getElementById("unit").value;
  let reason = document.getElementById("reason").value;
  let date = document.getElementById("date").value;
  saveEntry(foodItem, quantity, unit, reason, date);
  displayEntries();
  this.reset();
});

// Charts
function updateCharts(entries) {
  // Separate solids and liquids
  let solids = entries.filter(e => e.unit === "kg");
  let liquids = entries.filter(e => e.unit === "litres");

  // Waste by day of week (solids only for simplicity)
  let dayData = {Mon:0,Tue:0,Wed:0,Thu:0,Fri:0,Sat:0,Sun:0};
  solids.forEach(e => dayData[e.day] += Number(e.quantity));

  new Chart(document.getElementById('chart1'), {
    type: 'bar',
    data: {
      labels: Object.keys(dayData),
      datasets: [{ label: 'Solid Waste (kg)', data: Object.values(dayData), backgroundColor: 'rgba(255,99,132,0.5)' }]
    }
  });

  // Waste trend over time (all entries)
  let trendLabels = entries.map(e => e.date);
  let trendData = entries.map(e => e.quantity);
  new Chart(document.getElementById('chart2'), {
    type: 'line',
    data: { labels: trendLabels, datasets: [{ label: 'Waste Trend', data: trendData, borderColor: 'blue', fill: false }] }
  });

  // Waste by item (pie chart)
  let itemData = {};
  entries.forEach(e => itemData[e.foodItem] = (itemData[e.foodItem]||0) + Number(e.quantity));
  new Chart(document.getElementById('chart3'), {
    type: 'pie',
    data: { labels: Object.keys(itemData), datasets: [{ data: Object.values(itemData), backgroundColor: ['red','green','blue','orange','purple'] }] }
  });
}

// Pattern detection
function detectPatterns(entries) {
  let weekendWaste = entries.filter(e => ["Sat","Sun"].includes(e.day));
  if (weekendWaste.length > entries.length/2) {
    return "You waste more on weekends!";
  }
  let frequentItem = {};
  entries.forEach(e => frequentItem[e.foodItem] = (frequentItem[e.foodItem]||0)+1);
  let maxItem = Object.keys(frequentItem).reduce((a,b)=> frequentItem[a]>frequentItem[b]?a:b, "");
  if (frequentItem[maxItem] > 2) {
    return `You often waste ${maxItem}. Try buying less.`;
  }
  return "No strong pattern yet.";
}

// Tips
function generateTips(entries) {
  let tip = detectPatterns(entries);
  let total = entries.reduce((sum,e)=>sum+Number(e.quantity),0);
  let avg = total / (entries.length || 1);
  let unit = entries[0]?.unit || "kg";
  document.getElementById("tips").innerText = tip + "\nPredicted waste next week: " + avg.toFixed(1) + " " + unit;
}

// 🔔 Waste check for notifications
function checkWaste(entries) {
  let total = entries.reduce((sum,e)=>sum+Number(e.quantity),0);
  if (total > 5) {
    showNotification("Alert: You wasted more than 5 units this week!");
  }
}

// Initialize
// If already logged in, show app
if (localStorage.getItem("currentUser")) {
  document.getElementById("authSection").style.display = "none";
  document.getElementById("appSection").style.display = "block";
  displayEntries();
}