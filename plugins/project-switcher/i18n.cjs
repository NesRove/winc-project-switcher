'use strict';
const en = require('./locales/en-US.json');
const hans = require('./locales/zh-CN.json');
const hant = require('./locales/zh-TW.json');
let messages = en;
function setLocale(tag) {
  const locale = String(tag || '')
    .replaceAll('_', '-')
    .toLowerCase();
  const chinese = /^(zh|yue)(-|$)/.test(locale);
  const traditional = !locale.includes('-hans') && /(^yue|-hant|-tw|-hk|-mo)(-|$)/.test(locale);
  messages = chinese ? (traditional ? hant : hans) : en;
}
function t(key, values = {}) {
  const template = messages[key] ?? en[key];
  if (typeof template !== 'string') throw Error('Unknown translation key ' + key);
  return template.replace(/\{(\w+)\}/g, (_, name) => values[name] ?? '');
}
module.exports = { t, setLocale };
