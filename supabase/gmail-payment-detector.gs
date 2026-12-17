/**
 * PropLink payment detector — Google Apps Script (free).
 * Reads your bank's "credited via UPI" emails in Gmail and activates the matching customer's plan.
 *
 * Setup (2 minutes):
 *  1. Sign in to the Gmail account that receives your bank's credit alerts, open https://script.google.com → New project.
 *  2. Paste this whole file, replace SECRET below (get it by running in Supabase SQL Editor:
 *       select value from public.settings where key = 'bank_alert_secret';  ).
 *  3. Run `setup` once (click Run, approve the Gmail permission). It installs a 1-minute timer.
 *  4. Optional: run `test` to check how a sample alert is parsed.
 */
const SUPABASE_URL = "https://zqavstpteyspsboayffs.supabase.co";
const PUBLISHABLE_KEY = "sb_publishable_Nb9ka7TcSoJfRMtYInBvaw_BfG3kJ-0"; // public by design
const SECRET = "PASTE_SECRET_HERE";
const MIN_PAISE = 34901, MAX_PAISE = 34999; // only PropLink order amounts (₹349.01 – ₹349.99)

function setup() {
  ScriptApp.getProjectTriggers().forEach((t) => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger("check").timeBased().everyMinutes(1).create();
  check();
}

function check() {
  const props = PropertiesService.getScriptProperties();
  const done = JSON.parse(props.getProperty("done") || "[]");
  const threads = GmailApp.search('newer_than:1d (credited OR credit OR received) (UPI OR VPA OR IMPS)', 0, 30);
  threads.forEach((t) => t.getMessages().forEach((m) => {
    const id = m.getId();
    if (done.indexOf(id) !== -1) return;
    done.push(id);
    const hit = parseAlert(m.getSubject() + "\n" + m.getPlainBody());
    if (!hit || hit.paise < MIN_PAISE || hit.paise > MAX_PAISE) return;
    const res = UrlFetchApp.fetch(SUPABASE_URL + "/rest/v1/rpc/bank_credit", {
      method: "post", contentType: "application/json", muteHttpExceptions: true,
      headers: { apikey: PUBLISHABLE_KEY, Authorization: "Bearer " + PUBLISHABLE_KEY },
      payload: JSON.stringify({ p_secret: SECRET, p_amount_paise: hit.paise, p_ref: hit.ref }),
    });
    console.log(hit.paise + " → " + res.getContentText());
  }));
  props.setProperty("done", JSON.stringify(done.slice(-300)));
}

/** Finds the credited amount (not the balance) and the 12-digit UPI reference. */
function parseAlert(text) {
  if (!/credit/i.test(text)) return null;
  const AMT = "(?:Rs\\.?|INR|₹)\\s*([\\d,]+(?:\\.\\d{1,2})?)";
  const m = new RegExp("credited[^.\\n]{0,80}?" + AMT, "i").exec(text) || new RegExp(AMT + "[^.\\n]{0,60}?credited", "i").exec(text)
    || new RegExp("received[^.\\n]{0,40}?" + AMT, "i").exec(text);
  if (!m) return null;
  const paise = Math.round(parseFloat(m[1].replace(/,/g, "")) * 100);
  const ref = /\b(\d{12})\b/.exec(text);
  return { paise: paise, ref: ref ? ref[1] : null };
}

function test() {
  console.log(JSON.stringify(parseAlert("Rs. 349.07 credited to A/c XX1234 on 17-12-26 via UPI Ref No 412345678901. Avl Bal Rs. 12,345.00")));
}
