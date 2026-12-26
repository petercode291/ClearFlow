export const CATEGORIES = ["Food & dining","Transport","Shopping","Bills & utilities","Housing","Health","Entertainment","Education","Travel","Salary","Freelance","Other"];
export const CATEGORY_META = {
  "Food & dining":["🍜","#e7a35b"],Transport:["🚕","#6b9ed1"],Shopping:["🛍️","#aa8bc9"],
  "Bills & utilities":["💡","#d3ae62"],Housing:["🏠","#7eaa8a"],Health:["♥","#d78383"],
  Entertainment:["🎬","#8c9ad0"],Education:["📚","#79aaa5"],Travel:["✈️","#d39b70"],
  Salary:["↗","#71a982"],Freelance:["✦","#79aaa5"],Other:["•","#9aa59d"]
};
export const uid = () => crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
export const money = (amount, currency = "INR") => new Intl.NumberFormat("en-IN",{style:"currency",currency,maximumFractionDigits:2}).format(Number(amount)||0);
export const monthKey = date => String(date).slice(0,7);
export const sum = values => values.reduce((total, value) => total + Number(value.amount || 0), 0);
export function totals(transactions, month = monthKey(new Date().toISOString())) {
  const rows = transactions.filter(t => monthKey(t.date) === month);
  const income = sum(rows.filter(t => t.type === "income"));
  const expenses = sum(rows.filter(t => t.type === "expense"));
  return { income, expenses, balance: income-expenses, rows };
}
export function categoryTotals(transactions, month) {
  const map = new Map();
  transactions.filter(t => t.type === "expense" && (!month || monthKey(t.date) === month))
    .forEach(t => map.set(t.category, (map.get(t.category)||0)+Number(t.amount)));
  return [...map.entries()].map(([category, amount]) => ({category,amount})).sort((a,b)=>b.amount-a.amount);
}
export function validateTransaction(t) {
  if (!t.description?.trim()) throw new Error("Add a description.");
  if (!Number.isFinite(Number(t.amount)) || Number(t.amount) <= 0) throw new Error("Enter an amount greater than zero.");
  if (!["income","expense"].includes(t.type)) throw new Error("Choose income or expense.");
  if (!t.date || Number.isNaN(Date.parse(t.date))) throw new Error("Choose a valid date.");
  return {...t, description:t.description.trim(), amount:Number(t.amount)};
}
