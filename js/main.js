'use strict';
const byId = id => document.getElementById(id);
const form = byId('loanForm');
const results = byId('resultsSection');
const icon = name => `<svg class="icon" aria-hidden="true"><use href="#${name}"/></svg>`;
const number = (v, digits = 0) => Number(v).toLocaleString('en-US', {
  minimumFractionDigits: digits,
  maximumFractionDigits: Math.max(digits, 2)
});
const percent = v => number(v * 100) + '%';
const two = n => String(n).padStart(2, '0');

const options = {
  employment_status: ['Full-time', 'Self-employed', 'Part-time', 'Not employed', 'Retired', 'Other'],
  income_range: ['Not displayed', 'Not employed', '$0', '$1-24,999', '$25,000-49,999', '$50,000-74,999', '$75,000-99,999', '$100,000+'],
  state: {
    AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado',
    CT: 'Connecticut', DE: 'Delaware', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho',
    IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana',
    ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi',
    MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey',
    NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma',
    OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota',
    TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington',
    WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming'
  }
};

const groups = [
  ['Borrower details', 'person', [
    ['employment_status', 'Employment status', 'Full-time'],
    ['employment_duration', 'Employment duration', 0, 'months'],
    ['state', 'State of residence', 'CA'],
    ['income_range', 'Annual income range', '$50,000-74,999'],
    ['monthly_income', 'Monthly income', 5000, '$'],
    ['income_verifiable', 'Verifiable income', true],
    ['is_homeowner', 'Homeowner', true],
    ['in_group', 'Prosper group member', false]
  ]],
  ['Credit profile', 'credit', [
    ['credit_score_lower', 'Credit score minimum', 700, '', 300, 860],
    ['credit_score_upper', 'Credit score maximum', 719, '', 300, 860],
    ['debt_to_income', 'Debt-to-income ratio', 0.2, 'ratio', 0, 10],
    ['current_credit_lines', 'Current credit lines', 5],
    ['revolving_balance', 'Revolving balance', 5000, '$'],
    ['bankcard_utilization', 'Bankcard utilization', 0.3, 'ratio', 0, 5],
    ['delinquencies_7y', 'Delinquencies in 7 years', 0],
    ['amount_delinquent', 'Amount delinquent', 0, '$'],
    ['public_records', 'Public records in 10 years', 0]
  ]],
  ['Financial history', 'history', [
    ['total_inquiries', 'Total inquiries', 0],
    ['inquiries_6m', 'Inquiries in 6 months', 0],
    ['total_trades', 'Total trades', 0],
    ['trades_never_delinquent', 'Trades never delinquent', 100, '%', 0, 100],
    ['available_credit', 'Available bankcard credit', 0, '$'],
    ['investors', 'Investors', 1, '', 1],
    ['investment_friends_amount', 'Investment from friends', 0, '$'],
    ['recommendations', 'Recommendations', 0]
  ]]
];

function field([id, text, value, unit = '', min = 0, max = '']) {
  const attrs = `id="${id}" name="${id}"`;
  if (typeof value === 'boolean') {
    return `<label class="toggle"><input type="checkbox" ${attrs} ${value ? 'checked' : ''}>${text}</label>`;
  }
  let control;
  if (options[id]) {
    const choices = Array.isArray(options[id]) ? options[id].map(v => [v, v]) : Object.entries(options[id]);
    control = `<select ${attrs} required>${choices.map(([key, label]) =>
      `<option value="${key}" ${value === key ? 'selected' : ''}>${label}</option>`).join('')}</select>${icon('down')}`;
  } else {
    const step = unit && unit !== 'months' && id !== 'investment_friends_amount' ? 'any' : '1';
    control = `<input type="number" ${attrs} min="${min}" ${max ? 'max="' + max + '"' : ''} step="${step}" value="${value}" required>`;
    if (unit === '$') control = '<span>$</span>' + control;
    else if (unit === 'ratio') control += `<span id="${id}_pct"></span>`;
    else if (unit) control += `<span>${unit}</span>`;
  }
  return `<label for="${id}">${text}<span class="control">${control}</span></label>`;
}

byId('fields').innerHTML = groups.map(([name, glyph, fields], i) => {
  const regular = fields.filter(f => typeof f[2] !== 'boolean');
  const switches = fields.filter(f => typeof f[2] === 'boolean');
  return `<section class="panel"><h2><i>${icon(glyph)}</i>${name}<small>0${i + 2} / 04</small></h2>
    <div class="grid">${regular.map(field).join('')}</div>
    ${switches.length ? '<div class="switches">' + switches.map(field).join('') + '</div>' : ''}</section>`;
}).join('');

const titles = [
  'Prime home improvement', 'Low-debt homeowner', 'High-income borrower',
  'Debt consolidation', 'Stretched repayment', 'Moderate-risk refinance',
  'High-risk credit', 'Recent delinquencies', 'Elevated default risk'
];

const cards = EXAMPLES.map(({ id, category, data, description }) => {
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'case';
  card.title = description;
  card.dataset.id = String(id);
  card.innerHTML = `<span class="index">${two(id)}</span><span>${titles[id - 1]}
    <small>$${number(data.loan_amount)} <em>&middot;</em> FICO ${data.credit_score_lower}-${data.credit_score_upper}</small></span>${icon('chevron')}`;
  card.addEventListener('click', () => {
    selected = id;
    variant = '';
    for (const [key, value] of Object.entries(data)) {
      if (typeof value === 'boolean') byId(key).checked = value;
      else byId(key).value = value;
    }
    toggleCases(false);
    prepare();
  });
  byId(category + '-examples-list').append(card);
  return card;
});

const browse = byId('browse');
function toggleCases(open) {
  browse.setAttribute('aria-expanded', String(open));
  byId('cases').classList.toggle('expanded', open);
}
browse.onclick = () => toggleCases(browse.getAttribute('aria-expanded') !== 'true');

let selected = 0;
let variant = '';
const submit = byId('analyze');
const termSelect = byId('term');
const segments = document.querySelectorAll('.segments button');
segments.forEach(btn => {
  btn.onclick = () => {
    termSelect.value = btn.value;
    termSelect.dispatchEvent(new Event('input', { bubbles: true }));
  };
});

const dollars = [...document.querySelectorAll('.money input')];
for (const input of dollars) input.insertAdjacentHTML('afterend', '<b aria-hidden="true"></b>');

function refresh() {
  results.hidden = true;
  cards.forEach((card, i) => card.setAttribute('aria-pressed', String(i + 1 === selected)));
  segments.forEach(btn => btn.setAttribute('aria-pressed', String(termSelect.value === btn.value)));
  for (const input of dollars) {
    input.nextElementSibling.textContent = input.value ? number(input.value, input.id === 'monthly_payment' ? 2 : 0) : '';
  }
  for (const k of ['lender_yield', 'debt_to_income', 'bankcard_utilization']) {
    byId(k === 'lender_yield' ? 'yieldValue' : k + '_pct').textContent = byId(k).value ? percent(byId(k).value) : '';
  }
  byId('selection').textContent = (selected ? 'Case ' + two(selected) + ' · ' + titles[selected - 1] : 'Custom application') + variant;
  byId('summary').textContent = `$${number(byId('loan_amount').value)} · ${termSelect.value} months · $${number(byId('monthly_payment').value, 2)}/month`;
}

const motion = matchMedia('(prefers-reduced-motion: reduce)');
function reveal(el) {
  el.focus({ preventScroll: true });
  el.scrollIntoView({ behavior: motion.matches ? 'instant' : 'smooth', block: 'center' });
}
function prepare() {
  refresh();
  reveal(submit);
  if (!motion.matches) {
    submit.animate(
      [{ boxShadow: '0 0 0 0 rgba(70, 73, 232, 0.55)' }, { boxShadow: '0 0 0 14px rgba(70, 73, 232, 0)' }],
      { delay: 380, duration: 720, iterations: 2 }
    );
  }
}

form.oninput = () => {
  selected = 0;
  variant = '';
  refresh();
};
form.onreset = () => {
  selected = 0;
  variant = '';
  queueMicrotask(refresh);
};
refresh();

function readApplication() {
  return Object.fromEntries(Object.keys(EXAMPLES[0].data).map(k => {
    const input = byId(k);
    return [k, input.type === 'checkbox' ? input.checked : typeof EXAMPLES[0].data[k] === 'number' ? Number(input.value) : input.value];
  }));
}

form.onsubmit = e => {
  e.preventDefault();
  const t0 = performance.now();
  const data = readApplication();
  const result = predictEnsemble(preprocessInput(data));
  const offers = result.approved ? [] : findAlternatives(data).slice(0, 6);
  const elapsed = Math.max(0.1, performance.now() - t0).toFixed(1);

  results.innerHTML = `<div class="decision ${result.approved ? 'approved' : 'declined'}">
    <div>
      <h2><i>${icon(result.approved ? 'check' : 'cross')}</i>Loan ${result.approved ? 'Approved' : 'Declined'}</h2>
      ${result.highRiskFlag ? '<strong class="flag">High-Risk Tier (80%+ Precision Flag)</strong>' : ''}
    </div>
    <div class="meta-metrics">
      <div class="risk">Repayment confidence <b>${(100 * result.probability).toFixed(1)}%</b></div>
      <div class="risk">Estimated default risk <b>${(100 * result.riskProbability).toFixed(1)}%</b></div>
      <span class="latency-tag">${elapsed} ms on-device</span>
    </div>
  </div>`;

  if (offers.length) {
    results.insertAdjacentHTML('beforeend', `<h2>Restructured alternatives</h2>
      <p>Select a model-approved term structure below, then analyze the application again.</p>
      <div class="offers">${offers.map((a, i) => `<button type="button" class="offer">
        <span>Option ${i + 1} ${icon('up')}</span>
        <strong>$${number(a.amount)}</strong>
        <span>${a.term} months &middot; ${percent(a.yield)} yield</span>
        <span>Monthly payment <b>$${number(a.monthly_payment, 2)}</b></span>
      </button>`).join('')}</div>`);
    results.querySelectorAll('.offer').forEach((el, i) => {
      el.onclick = () => {
        const a = offers[i];
        byId('loan_amount').value = a.amount;
        byId('monthly_payment').value = a.monthly_payment;
        termSelect.value = a.term;
        byId('lender_yield').value = a.yield;
        variant = ' · Option ' + (i + 1);
        prepare();
      };
    });
  } else if (!result.approved) {
    results.insertAdjacentHTML('beforeend', '<p>No revised principal, term, or yield combination satisfied the underwriting criteria.</p>');
  }

  results.hidden = false;
  reveal(results);
};

/* Report Modal with Saved Scroll Position */
const modal = byId('report');
const reader = modal.querySelector('.reader');
const storageKey = 'formuloan.study.scrollTop';
let position = 0;
try { position = Number(sessionStorage.getItem(storageKey)) || 0; } catch {}

function trackReading() {
  if (!modal.open) return;
  position = reader.scrollTop;
  const range = reader.scrollHeight - reader.clientHeight;
  byId('progress').style.transform = 'scaleX(' + (range > 0 ? Math.min(1, position / range) : 1) + ')';
  try { sessionStorage.setItem(storageKey, String(position)); } catch {}
}

byId('openReport').onclick = () => {
  modal.showModal();
  reader.scrollTop = position;
  trackReading();
};
function closeReport() {
  trackReading();
  modal.close();
}
reader.addEventListener('scroll', trackReading);
byId('closeReport').onclick = closeReport;
modal.oncancel = e => { e.preventDefault(); closeReport(); };
modal.onclick = e => {
  const rect = modal.getBoundingClientRect();
  if (e.target === modal && (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)) {
    closeReport();
  }
};
window.addEventListener('resize', trackReading);
