const API = "https://nutrify-2-khbr.onrender.com";
const GOALS = { calories: 2000, protein: 120, carbs: 250, fats: 70 };
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const state = { foods: [], meals: [], recipes: [], recipeFilter: "all", search: "", date: localDate(new Date()), authMode: "login", toastTimer: null };

function localDate(date) { const d = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return d.toISOString().slice(0, 10); }
function safe(value = "") { return String(value).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }
function tokenPayload() { try { return JSON.parse(atob((localStorage.getItem("Token") || "").split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))); } catch { return null; } }
function currentUser() { return tokenPayload(); }
function number(value) { return Math.round(Number(value) || 0); }
function foodImage(food) { return food?.image || ""; }
function foodEmoji(food) { const category = (food?.category || "").toLowerCase(); return category.includes("fruit") ? "🍎" : category.includes("grain") ? "🌾" : "🥗"; }
function mealTotals(meals = state.meals) { return meals.reduce((out, meal) => { const food = meal.foodId || meal.food || {}; const qty = Number(meal.quantity) || 1; for (const key of ["calories", "protein", "carbs", "fats"]) out[key] += (Number(food[key]) || 0) * qty; return out; }, { calories: 0, protein: 0, carbs: 0, fats: 0 }); }
async function request(url, options = {}) { const token = localStorage.getItem("Token"); const response = await fetch(`${API}${url}`, { ...options, headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(options.headers || {}) } }); const body = await response.json().catch(() => ({})); if (!response.ok) throw new Error(body.message || body.Meassage || "Something went wrong. Please try again."); return body; }
function showToast(message, error = false) { const toast = $("#toast"); toast.textContent = message; toast.className = `toast show${error ? " error" : ""}`; clearTimeout(state.toastTimer); state.toastTimer = setTimeout(() => toast.classList.remove("show"), 3200); }
function activeDate() { return state.date; }
function apiDate(date = state.date) { const [year, month, day] = date.split("-"); return `${Number(day)}/${Number(month)}/${year}`; }

function setView(name) {
  const valid = ["dashboard", "diary", "foods", "recipes"].includes(name) ? name : "dashboard";
  $$(".view").forEach(view => view.classList.toggle("active", view.id === `view-${valid}`));
  $$(".nav-item").forEach(button => button.classList.toggle("active", button.dataset.view === valid));
  const labels = { dashboard: "Overview", diary: "Food diary", foods: "Food library", recipes: "Recipes" };
  $("#crumb-current").textContent = labels[valid];
  location.hash = valid;
  if (valid === "diary") loadMeals();
  if (valid === "foods") loadFoods(state.search);
  if (valid === "recipes" && !state.recipes.length) loadRecipes();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function syncProfile() {
  const user = currentUser();
  const name = user?.name || "Guest";
  const initial = user?.name?.trim()?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || "G";
  $("#profile-name").textContent = name;
  $("#profile-email").textContent = user?.email || "Your food journey";
  $("#avatar").textContent = initial;
  $("#top-avatar").textContent = initial;
  $("#welcome-title").innerHTML = user?.name ? `${safe(user.name.split(" ")[0])}’s nutrition today<span class="title-period">.</span>` : `Today at a glance<span class="title-period">.</span>`;
  $("#welcome-title").nextElementSibling.textContent = "Your food and nutrition for the day.";
}

async function loadFoods(query = "") {
  state.search = query.trim();
  const root = $("#food-grid");
  if (root) root.innerHTML = '<div class="empty-library">Loading your food library…</div>';
  try {
    const foods = await request(state.search ? `/food/${encodeURIComponent(state.search)}` : "/food");
    state.foods = Array.isArray(foods) ? foods : [];
    renderFoods();
    return state.foods;
  } catch (error) {
    state.foods = [];
    if (root) root.innerHTML = `<div class="empty-library">${safe(error.message)}<br><br>Check that the Nutrify server and food database are running.</div>`;
    return [];
  }
}

function renderFoods() {
  const root = $("#food-grid");
  if (!root) return;
  if (!state.foods.length) { root.innerHTML = '<div class="empty-library">No foods found. Try another search, or add foods to the library as an admin.</div>'; return; }
  root.innerHTML = state.foods.map(food => `<article class="food-card"><div class="food-card-top"><div><h3>${safe(food.name)}</h3><div class="food-category">${safe(food.category || "Food")}${food.servingSize ? ` · ${safe(food.servingSize)} ${safe(food.servingUnit || "g")}` : ""}</div></div><button class="food-add" data-add-food="${safe(food._id)}">＋ Add</button></div><div class="food-calories">${number(food.calories)} <small>kcal</small></div><div class="food-meta"><span>Protein ${number(food.protein)}g</span><span>Carbs ${number(food.carbs)}g</span><span>Fat ${number(food.fats)}g</span></div></article>`).join("");
}

async function loadMeals() {
  const user = currentUser();
  if (!user?.id) { state.meals = []; renderMeals(); return; }
  try {
    const result = await request(`/mytrack/${encodeURIComponent(user.id)}/${encodeURIComponent(activeDate())}`);
    state.meals = Array.isArray(result) ? result : [];
  } catch (error) { state.meals = []; showToast(error.message, true); }
  renderMeals();
}

function renderMeals() {
  const totals = mealTotals();
  const consumed = totals.calories;
  const remaining = Math.max(0, GOALS.calories - consumed);
  const calorieProgress = Math.min(consumed / GOALS.calories, 1);
  $("#calories-eaten").textContent = number(consumed).toLocaleString();
  $("#eaten-label").textContent = `${number(consumed).toLocaleString()} kcal`;
  $("#goal-label").textContent = `${GOALS.calories.toLocaleString()} kcal`;
  $("#remaining-label").textContent = `${number(remaining).toLocaleString()} kcal`;
  $("#calorie-ring").style.strokeDashoffset = String(471.2 * (1 - calorieProgress));
  for (const key of ["protein", "carbs", "fats"]) {
    const percent = Math.min(100, Math.round(totals[key] / GOALS[key] * 100));
    $(`#${key}-value`).textContent = number(totals[key]);
    $(`#${key}-percent`).textContent = `${percent}%`;
    $(`#${key}-bar`).style.width = `${percent}%`;
  }
  $("#diary-calories").textContent = number(consumed).toLocaleString();
  $("#diary-calorie-bar").style.width = `${calorieProgress * 100}%`;
  $("#diary-protein").textContent = `${number(totals.protein)} g`;
  $("#diary-carbs").textContent = `${number(totals.carbs)} g`;
  $("#diary-fats").textContent = `${number(totals.fats)} g`;
  $("#meal-count").textContent = `${state.meals.length} ${state.meals.length === 1 ? "meal" : "meals"}`;
  const content = state.meals.map(meal => {
    const food = meal.foodId || meal.food || {};
    const quantity = Number(meal.quantity) || 1;
    const image = foodImage(food);
    const thumb = image ? `<img src="${safe(image)}" alt="" loading="lazy">` : foodEmoji(food);
    return `<div class="meal-item"><div class="meal-thumb">${thumb}</div><div class="meal-info"><strong>${safe(food.name || "Food")}</strong><small>${quantity} serving${quantity === 1 ? "" : "s"} · ${safe(food.category || "Food")}</small></div><span class="meal-calories">${number((Number(food.calories) || 0) * quantity)} kcal</span></div>`;
  }).join("");
  $("#dashboard-meals").innerHTML = content || '<div class="empty-meals">Your day is a blank canvas. Add your first meal.</div>';
  $("#diary-meals").innerHTML = content || '<div class="empty-meals">Nothing logged for this day yet.</div>';
}

async function addMeal(food, quantity = 1) {
  const user = currentUser();
  if (!user?.id) { openAuth("login"); showToast("Sign in to save food to your diary."); return; }
  try {
    await request("/addtrack", { method: "POST", body: JSON.stringify({ userId: user.id, foodId: food._id, quantity: Number(quantity), date: apiDate() }) });
    showToast(`${food.name} added to your diary.`);
    await loadMeals();
  } catch (error) { showToast(error.message, true); }
}

async function searchFoods(query, target) {
  const searchRoot = $(target);
  if (!query.trim()) { searchRoot.innerHTML = '<div class="empty-search"><span>⌕</span><p>Type a food name to search</p></div>'; return; }
  searchRoot.innerHTML = '<div class="empty-search"><span>⌕</span><p>Searching your food library…</p></div>';
  try {
    const foods = await request(`/food/${encodeURIComponent(query.trim())}`);
    if (!Array.isArray(foods) || !foods.length) { searchRoot.innerHTML = '<div class="empty-search"><span>⌕</span><p>No matching foods found. Try another search.</p></div>'; return; }
    searchRoot.innerHTML = foods.map(food => `<div class="search-result"><div class="meal-thumb">${foodImage(food) ? `<img src="${safe(foodImage(food))}" alt="" loading="lazy">` : foodEmoji(food)}</div><div class="result-copy"><strong>${safe(food.name)}</strong><small>${safe(food.category || "Food")} · Protein ${number(food.protein)}g · Carbs ${number(food.carbs)}g</small></div><div class="result-calories">${number(food.calories)} kcal<small>per serving</small></div><input class="quantity-input" aria-label="Number of servings for ${safe(food.name)}" type="number" min="0.25" step="0.25" value="1" data-quantity="${safe(food._id)}"><button class="add-result" aria-label="Add ${safe(food.name)} to diary" data-add-food="${safe(food._id)}">＋</button></div>`).join("");
    searchRoot.dataset.results = JSON.stringify(foods);
  } catch (error) { searchRoot.innerHTML = `<div class="empty-search"><span>!</span><p>${safe(error.message)}</p></div>`; }
}

async function loadRecipes() {
  const root = $("#recipe-grid");
  root.innerHTML = '<div class="loading-state">Finding something delicious…</div>';
  try {
    const response = await fetch("https://dummyjson.com/recipes?limit=24");
    if (!response.ok) throw new Error("Couldn’t load recipes right now.");
    const data = await response.json();
    state.recipes = data.recipes || [];
    renderRecipes();
  } catch { root.innerHTML = '<div class="no-recipes">Recipes need an internet connection. Please try again in a moment.</div>'; }
}

function renderRecipes() {
  const root = $("#recipe-grid");
  const query = $("#recipe-search").value.trim().toLowerCase();
  const recipes = state.recipes.filter(recipe => {
    const matchesQuery = !query || recipe.name.toLowerCase().includes(query) || (recipe.tags || []).some(tag => tag.toLowerCase().includes(query));
    const mealType = (recipe.mealType || []).join(" ").toLowerCase();
    return matchesQuery && (state.recipeFilter === "all" || mealType.includes(state.recipeFilter));
  });
  if (!recipes.length) { root.innerHTML = '<div class="no-recipes">No recipes match that search. Try a different ingredient.</div>'; return; }
  root.innerHTML = recipes.map(recipe => `<article class="recipe-card"><img class="recipe-image" src="${safe(recipe.image)}" alt="${safe(recipe.name)}" loading="lazy"><div class="recipe-content"><div class="recipe-meta"><span>${safe((recipe.mealType || ["MEAL"])[0])}</span><span>${number(recipe.prepTimeMinutes + recipe.cookTimeMinutes)} min</span></div><h3>${safe(recipe.name)}</h3><div class="recipe-tags">${(recipe.tags || []).slice(0, 3).map(tag => `<span class="recipe-tag">${safe(tag)}</span>`).join("")}</div><div class="recipe-bottom"><span class="recipe-rating">★ ${Number(recipe.rating || 0).toFixed(1)}</span><span class="recipe-calories">${number(recipe.caloriesPerServing)} kcal / serve</span></div><div class="recipe-detail-hint">${(recipe.ingredients || []).length} ingredients · ${number(recipe.servings)} servings</div><button class="recipe-details-button" type="button" data-open-recipe="${safe(recipe.id)}">Ingredients & instructions <span>→</span></button></div></article>`).join("");
}

function openRecipeDetails(recipeId) {
  const recipe = state.recipes.find(item => String(item.id) === String(recipeId));
  if (!recipe) return;
  const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : [];
  const instructions = Array.isArray(recipe.instructions) ? recipe.instructions : [];
  const type = (recipe.mealType || ["Recipe"])[0];
  $("#recipe-detail-content").innerHTML = `<img class="recipe-detail-image" src="${safe(recipe.image)}" alt="${safe(recipe.name)}"><div class="recipe-detail-body"><div class="recipe-meta"><span>${safe(type)}</span><span>${number(recipe.prepTimeMinutes)} min prep · ${number(recipe.cookTimeMinutes)} min cook</span></div><h2 id="recipe-detail-title">${safe(recipe.name)}</h2><div class="recipe-detail-facts"><span><strong>${number(recipe.caloriesPerServing)}</strong> kcal / serving</span><span><strong>${number(recipe.servings)}</strong> servings</span><span><strong>★ ${Number(recipe.rating || 0).toFixed(1)}</strong> rating</span></div><div class="recipe-detail-columns"><section><h3>Ingredients <span>${ingredients.length}</span></h3>${ingredients.length ? `<ul class="ingredient-list">${ingredients.map(ingredient => `<li><span class="ingredient-check">✓</span>${safe(ingredient)}</li>`).join("")}</ul>` : '<p class="recipe-detail-empty">Ingredients aren’t available for this recipe.</p>'}</section><section><h3>Instructions <span>${instructions.length} steps</span></h3>${instructions.length ? `<ol class="instruction-list">${instructions.map((step, index) => `<li><span class="instruction-number">${String(index + 1).padStart(2, "0")}</span><p>${safe(step)}</p></li>`).join("")}</ol>` : '<p class="recipe-detail-empty">Instructions aren’t available for this recipe.</p>'}</section></div></div>`;
  $("#recipe-modal").hidden = false;
  $("#recipe-modal-close").focus();
}

function closeRecipeDetails() { $("#recipe-modal").hidden = true; }

function openAuth(mode = "login") { $("#auth-screen").hidden = false; $(".app-shell").hidden = true; setAuthMode(mode); $("#auth-message").textContent = ""; }
function closeAuth() { $("#auth-screen").hidden = true; $(".app-shell").hidden = false; }
function setAuthMode(mode) {
  state.authMode = mode;
  $$(".auth-tab").forEach(tab => tab.classList.toggle("selected", tab.dataset.authMode === mode));
  $("#auth-title").textContent = mode === "login" ? "Welcome back" : "Create your account";
  $("#auth-intro").textContent = mode === "login" ? "Sign in to continue your nutrition journey." : "Join Nutrify and start tracking your meals.";
  const fields = mode === "login" ? [
    ["Email address", "email", "email", "you@example.com", "full"],
    ["Password", "password", "password", "Enter your password", "full"]
  ] : [
    ["Full name", "name", "text", "Enter your full name", "full"],
    ["Email address", "email", "email", "you@example.com", "full"],
    ["Age", "age", "number", "18", ""],
    ["Height (cm)", "height", "number", "165", ""],
    ["Weight (kg)", "weight", "number", "60", ""],
    ["Password", "password", "password", "At least 8 characters", "full"]
  ];
  $("#auth-form").innerHTML = fields.map(([label, name, type, placeholder, width]) => `<label class="auth-field ${width}"><span>${label}</span><input name="${name}" type="${type}" placeholder="${placeholder}" ${type === "number" ? 'min="1" step="any"' : ""} ${name === "password" ? 'minlength="8"' : ""} autocomplete="${name === "password" ? mode === "login" ? "current-password" : "new-password" : name === "email" ? "email" : name === "name" ? "name" : "off"}" required></label>`).join("") + `<button class="primary-button auth-submit" type="submit">${mode === "login" ? "Sign in" : "Create account"} <span>→</span></button>`;
}

async function submitAuth(event) {
  event.preventDefault();
  const button = $(".auth-submit");
  const message = $("#auth-message");
  const values = Object.fromEntries(new FormData(event.currentTarget).entries());
  message.textContent = ""; button.disabled = true; button.textContent = "One moment…";
  try {
    if (state.authMode === "register") {
      const payload = { ...values, age: Number(values.age), height: Number(values.height), weight: Number(values.weight), role: "user" };
      await request("/register", { method: "POST", body: JSON.stringify(payload) });
      setAuthMode("login");
      $("#auth-form [name=email]").value = values.email;
      $("#auth-form [name=password]").focus();
      message.textContent = "Your account is ready. Sign in to continue.";
      message.classList.add("success");
      return;
    }
    const result = await request("/login", { method: "POST", body: JSON.stringify(values) });
    if (!result.Token) throw new Error(result.message || result.Meassage || "We couldn’t sign you in.");
    localStorage.setItem("Token", result.Token);
    syncProfile(); closeAuth(); setView("dashboard"); showToast("Welcome to Nutrify. Your diary is ready."); await loadMeals();
  } catch (error) { message.classList.remove("success"); message.textContent = error.message; }
  finally { const activeButton = $(".auth-submit"); if (activeButton) { activeButton.disabled = false; activeButton.innerHTML = `${state.authMode === "login" ? "Sign in" : "Create account"} <span>→</span>`; } }
}

function init() {
  const now = new Date();
  $("#today-label").textContent = now.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  $("#diary-date").value = state.date;
  $$("[data-view]").forEach(button => button.addEventListener("click", () => setView(button.dataset.view)));
  $("#diary-date").addEventListener("change", event => { state.date = event.target.value || localDate(new Date()); loadMeals(); });
  $("#food-search-form").addEventListener("submit", event => { event.preventDefault(); searchFoods($("#food-search").value, "#search-results"); });
  $("#library-search-form").addEventListener("submit", event => { event.preventDefault(); loadFoods($("#library-search").value); });
  $("#recipe-search").addEventListener("input", renderRecipes);
  $("#recipe-grid").addEventListener("click", event => { const button = event.target.closest("[data-open-recipe]"); if (button) openRecipeDetails(button.dataset.openRecipe); });
  $("#recipe-modal-close").addEventListener("click", closeRecipeDetails);
  $("#recipe-modal").addEventListener("click", event => { if (event.target.id === "recipe-modal") closeRecipeDetails(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape") closeRecipeDetails(); });
  $$(".filter-chip").forEach(button => button.addEventListener("click", () => { state.recipeFilter = button.dataset.filter; $$(".filter-chip").forEach(item => item.classList.toggle("selected", item === button)); renderRecipes(); }));
  $("#search-results").addEventListener("click", event => { const button = event.target.closest("[data-add-food]"); if (!button) return; const food = JSON.parse($("#search-results").dataset.results || "[]").find(item => item._id === button.dataset.addFood); if (food) addMeal(food, $(`[data-quantity="${CSS.escape(food._id)}"]`, $("#search-results"))?.value || 1); });
  $("#food-grid").addEventListener("click", event => { const button = event.target.closest("[data-add-food]"); const food = state.foods.find(item => item._id === button?.dataset.addFood); if (food) addMeal(food); });
  $("#auth-form").addEventListener("submit", submitAuth);
  $$(".auth-tab").forEach(tab => tab.addEventListener("click", () => setAuthMode(tab.dataset.authMode)));
  for (const button of [$("#profile-button"), $("#top-avatar")]) button.addEventListener("click", () => { localStorage.removeItem("Token"); state.meals = []; syncProfile(); renderMeals(); openAuth("login"); });
  const user = currentUser();
  if (user?.id && user?.exp * 1000 > Date.now()) {
    syncProfile(); $("#auth-screen").hidden = true; $(".app-shell").hidden = false;
    const view = location.hash.replace("#", ""); setView(view || "dashboard"); loadMeals();
  } else {
    localStorage.removeItem("Token"); openAuth("login");
  }
}

document.addEventListener("DOMContentLoaded", init);
