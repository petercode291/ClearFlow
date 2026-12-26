import test from "node:test";
import assert from "node:assert/strict";
import { totals, categoryTotals, validateTransaction } from "../src/finance.js";

const sample = [
  {id:"1",type:"income",amount:50000,date:"2026-12-01",category:"Salary"},
  {id:"2",type:"expense",amount:1200,date:"2026-12-02",category:"Food & dining"},
  {id:"3",type:"expense",amount:800,date:"2026-11-02",category:"Transport"}
];

test("totals only includes records in requested month", () => {
  assert.deepEqual(totals(sample,"2026-12"), {income:50000,expenses:1200,balance:48800,rows:sample.slice(0,2)});
});
test("category totals aggregate expenses and ignore income", () => {
  assert.deepEqual(categoryTotals(sample,"2026-12"), [{category:"Food & dining",amount:1200}]);
});
test("transaction validation normalizes description and amount", () => {
  const tx=validateTransaction({description:"  Lunch ",amount:"120",type:"expense",date:"2026-12-03"});
  assert.equal(tx.description,"Lunch");assert.equal(tx.amount,120);
});
test("transaction validation rejects zero amount", () => {
  assert.throws(()=>validateTransaction({description:"Lunch",amount:0,type:"expense",date:"2026-12-03"}),/greater than zero/);
});
