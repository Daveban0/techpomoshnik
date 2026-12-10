#!/usr/bin/env node
"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

function loadCountHelper(file, language) {
  const line = fs.readFileSync(file, "utf8").split("\n").find(item => item.startsWith("function localizedCount("));
  assert.ok(line, `${file}: localized count helper exists`);
  const context = { document: { documentElement: { lang: language } } };
  vm.runInNewContext(`${line}\nthis.format = localizedCount;`, context);
  return context.format;
}

const ru = loadCountHelper("diagnostics.html", "ru");
const ruForms = ["сценарий", "сценария", "сценариев"];
for (const [number, expected] of [[0, "0 сценариев"], [1, "1 сценарий"], [2, "2 сценария"], [4, "4 сценария"], [5, "5 сценариев"], [11, "11 сценариев"], [21, "21 сценарий"], [22, "22 сценария"], [25, "25 сценариев"]]) {
  assert.equal(ru(number, ruForms, ["scenario", "scenarios"]), expected);
}
const en = loadCountHelper("en/diagnostics.html", "en");
for (const [number, expected] of [[0, "0 scenarios"], [1, "1 scenario"], [2, "2 scenarios"]]) {
  assert.equal(en(number, ruForms, ["scenario", "scenarios"]), expected);
}
console.log("Localized result-count tests passed for Russian declensions and English singular/plural.");
