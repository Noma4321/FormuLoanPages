/**
 * FormuLoan v2 - Main JavaScript (Zero-Backend Client-Side GBDT Edition)
 * Runs 100% live inference on a 39,788-loan Prosper LightGBM ensemble in the browser.
 */

function renderExamples() {
    const goodList = document.getElementById('good-examples-list');
    const nearList = document.getElementById('near-approval-examples-list');
    const badList = document.getElementById('bad-examples-list');

    let goodHtml = '';
    let nearHtml = '';
    let badHtml = '';

    EXAMPLES.forEach(example => {
        const tagsHtml = example.tags.map(tag => `<span class="tag">${tag}</span>`).join('');
        const statusText = example.category === 'good'
            ? 'Approved'
            : (example.category === 'near-approval' ? 'Restructurable' : 'High-Risk');
        const statusClass = example.category === 'good'
            ? 'good'
            : (example.category === 'near-approval' ? 'current' : 'bad');

        const cardHtml = `
            <div class="example-card ${example.category === 'good' ? 'good' : (example.category === 'near-approval' ? 'borderline' : 'bad')}" onclick="loadExample(${example.id})" data-id="${example.id}">
                <div class="card-header">
                    <h3>${example.name}</h3>
                    <span class="status-badge ${statusClass}">${statusText}</span>
                </div>
                <p class="example-description">${example.description}</p>
                <div class="tags">${tagsHtml}</div>
            </div>
        `;

        if (example.category === 'good') {
            goodHtml += cardHtml;
        } else if (example.category === 'near-approval') {
            nearHtml += cardHtml;
        } else {
            badHtml += cardHtml;
        }
    });

    goodList.innerHTML = goodHtml;
    nearList.innerHTML = nearHtml;
    badList.innerHTML = badHtml;
}

function loadExample(exampleId) {
    const example = EXAMPLES.find(e => e.id === exampleId);
    if (!example) return;

    const data = example.data;

    document.getElementById('employment_status').value = data.employment_status;
    document.getElementById('employment_duration').value = data.employment_duration;
    document.getElementById('income_range').value = data.income_range;
    document.getElementById('monthly_income').value = data.monthly_income;
    document.getElementById('is_homeowner').checked = data.is_homeowner;
    document.getElementById('state').value = data.state;
    document.getElementById('in_group').checked = data.in_group;

    document.getElementById('credit_score_lower').value = data.credit_score_lower;
    document.getElementById('credit_score_upper').value = data.credit_score_upper;
    document.getElementById('debt_to_income').value = data.debt_to_income;
    document.getElementById('current_credit_lines').value = data.current_credit_lines;
    document.getElementById('revolving_balance').value = data.revolving_balance;
    document.getElementById('bankcard_utilization').value = data.bankcard_utilization;
    document.getElementById('delinquencies_7y').value = data.delinquencies_7y;
    document.getElementById('amount_delinquent').value = data.amount_delinquent;
    document.getElementById('public_records').value = data.public_records;

    document.getElementById('loan_amount').value = data.loan_amount;
    document.getElementById('term').value = data.term;
    document.getElementById('listing_category').value = data.listing_category;
    document.getElementById('lender_yield').value = data.lender_yield;
    document.getElementById('monthly_payment').value = data.monthly_payment;

    document.getElementById('total_inquiries').value = data.total_inquiries;
    document.getElementById('inquiries_6m').value = data.inquiries_6m;
    document.getElementById('total_trades').value = data.total_trades;
    document.getElementById('trades_never_delinquent').value = data.trades_never_delinquent;
    document.getElementById('available_credit').value = data.available_credit;
    document.getElementById('investors').value = data.investors;
    document.getElementById('investment_friends_amount').value = data.investment_friends_amount;
    document.getElementById('recommendations').value = data.recommendations;
    document.getElementById('income_verifiable').checked = data.income_verifiable;

    document.querySelectorAll('.example-card').forEach(card => card.classList.remove('active'));
    const card = document.querySelector(`[data-id="${exampleId}"]`);
    if (card) card.classList.add('active');

    showToast(`Loaded: ${example.name}`);
    document.querySelector('.loan-form').scrollIntoView({ behavior: 'smooth' });
}

function showToast(message, isError = false) {
    const existingToast = document.querySelector('.toast');
    if (existingToast) existingToast.remove();

    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.textContent = message;
    if (isError) toast.style.background = '#DC3545';

    document.body.appendChild(toast);
    setTimeout(() => {
        toast.style.animation = 'slideIn 0.3s ease reverse';
        setTimeout(() => toast.remove(), 300);
    }, 2800);
}

function loadAlternative(amount, term, rate, payment) {
    document.getElementById('loan_amount').value = amount;
    document.getElementById('term').value = term;
    document.getElementById('lender_yield').value = rate;
    document.getElementById('monthly_payment').value = Number(payment).toFixed(2);

    showToast(`Loaded alternative: $${Number(amount).toLocaleString()} (${term} mo)`);
    document.querySelector('.loan-form').scrollIntoView({ behavior: 'smooth' });
}

function displayResults(result) {
    const resultsSection = document.getElementById('resultsSection');
    const riskPct = (result.riskProbability * 100).toFixed(1);
    const msText = result.elapsedMs !== undefined ? `${result.elapsedMs.toFixed(2)} ms on-device` : 'on-device';

    let html = '';

    if (result.approved) {
        html = `
            <div class="result-card result-approved">
                <h3>✅ LOAN APPROVED</h3>
                <p>Application passes credit underwriting criteria. <span class="perf-pill">${msText}</span></p>
                <p><strong>Repayment Confidence:</strong> ${result.confidence_pct}% &nbsp;·&nbsp; <strong>Estimated Default Risk:</strong> ${riskPct}%</p>
                <div class="probability-container">
                    <div class="probability-bar-bg">
                        <div class="probability-bar approved" style="width: ${result.confidence_pct}%">
                            ${result.confidence_pct >= 12 ? result.confidence_pct + '%' : ''}
                        </div>
                    </div>
                </div>
            </div>
        `;
    } else {
        const tierBadge = result.highRiskFlag
            ? `<span class="risk-flag-badge">HIGH-RISK TIER (80%+ Precision Flag)</span>`
            : `<span class="review-flag-badge">DECLINED (Standard Risk Cutoff)</span>`;

        html = `
            <div class="result-card result-rejected">
                <h3>${result.highRiskFlag ? '🚨 HIGH-RISK LOAN DECLINED' : '❌ LOAN DECLINED'} ${tierBadge}</h3>
                <p>${result.highRiskFlag
                    ? 'Flagged in the calibrated high-precision risk tier (validation-selected threshold targeting ≥80% default precision).'
                    : 'Application falls below the repayment threshold under the requested loan structure.'}
                    <span class="perf-pill">${msText}</span>
                </p>
                <p><strong>Repayment Confidence:</strong> ${result.confidence_pct}% &nbsp;·&nbsp; <strong>Estimated Default Risk:</strong> ${riskPct}%</p>
                <div class="probability-container">
                    <div class="probability-bar-bg">
                        <div class="probability-bar rejected" style="width: ${result.confidence_pct}%">
                            ${result.confidence_pct >= 12 ? result.confidence_pct + '%' : ''}
                        </div>
                    </div>
                </div>
            </div>
        `;

        if (result.alternatives && result.alternatives.length > 0) {
            html += `
                <div class="alternatives-section">
                    <h3 class="alternatives-title">💡 Counterfactual Restructured Terms (Approved):</h3>
                    <div class="alternatives-grid">
            `;

            const currentAmount = Number(document.getElementById('loan_amount').value);
            const currentTerm = Number(document.getElementById('term').value);
            const currentYield = Number(document.getElementById('lender_yield').value);

            result.alternatives.forEach((alt, index) => {
                const diffAmount = alt.amount - currentAmount;
                const diffTerm = alt.term - currentTerm;
                const diffYield = alt.yield - currentYield;

                const amountClass = diffAmount > 0 ? 'diff-pos' : (diffAmount < 0 ? 'diff-neg' : 'diff-neutral');
                const amountSign = diffAmount > 0 ? '+' : '';
                const termClass = diffTerm > 0 ? 'diff-pos' : (diffTerm < 0 ? 'diff-neg' : 'diff-neutral');
                const termSign = diffTerm > 0 ? '+' : '';
                const yieldClass = diffYield > 0 ? 'diff-neg' : (diffYield < 0 ? 'diff-pos' : 'diff-neutral');
                const yieldSign = diffYield > 0 ? '+' : '';
                const payment = Number(alt.monthly_payment).toFixed(2);

                html += `
                    <div class="alternative-card" onclick="loadAlternative(${alt.amount}, ${alt.term}, ${alt.yield}, ${payment})" style="cursor: pointer;">
                        <h4>Option ${index + 1}</h4>
                        <div class="alt-row">
                            <span class="alt-label">Principal:</span>
                            <span class="alt-value">
                                $${alt.amount.toLocaleString()}
                                <span class="diff ${amountClass}">(${amountSign}$${diffAmount.toLocaleString()})</span>
                            </span>
                        </div>
                        <div class="alt-row">
                            <span class="alt-label">Term:</span>
                            <span class="alt-value">
                                ${alt.term} mo
                                <span class="diff ${termClass}">(${termSign}${diffTerm} mo)</span>
                            </span>
                        </div>
                        <div class="alt-row">
                            <span class="alt-label">Lender Yield:</span>
                            <span class="alt-value">
                                ${(alt.yield * 100).toFixed(1)}%
                                <span class="diff ${yieldClass}">(${yieldSign}${(diffYield * 100).toFixed(1)}%)</span>
                            </span>
                        </div>
                        <div class="alt-row">
                            <span class="alt-label">Amortized Payment:</span>
                            <span class="alt-value">$${payment}/mo</span>
                        </div>
                        <div class="alt-confidence approved">
                            ✅ ${(alt.probability * 100).toFixed(1)}% repayment confidence
                        </div>
                    </div>
                `;
            });

            html += `</div></div>`;
        } else {
            html += `
                <div class="alternatives-section">
                    <div class="result-card" style="background: #FFF3CD; border-left-color: #FFC107;">
                        <p><strong>⚠️ No viable restructured terms found.</strong> Underlying credit risk remains above underwriting limits across tested principal, term, and rate combinations.</p>
                    </div>
                </div>
            `;
        }
    }

    resultsSection.innerHTML = html;
    resultsSection.style.display = 'block';
    resultsSection.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

document.addEventListener('DOMContentLoaded', function() {
    renderExamples();

    const toggleBtn = document.getElementById('toggleResearchBtn');
    const researchPanel = document.getElementById('researchPanel');
    if (toggleBtn && researchPanel) {
        toggleBtn.addEventListener('click', function() {
            researchPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        });
    }

    const form = document.getElementById('loanForm');
    const submitBtn = form.querySelector('.submit-btn');
    const btnText = submitBtn.querySelector('.btn-text');
    const btnLoader = submitBtn.querySelector('.btn-loader');

    form.addEventListener('submit', function(e) {
        e.preventDefault();

        submitBtn.disabled = true;
        btnText.style.display = 'none';
        btnLoader.style.display = 'inline';

        const formData = new FormData(form);
        const data = {};
        for (let [key, value] of formData.entries()) {
            data[key] = value;
        }
        data.is_homeowner = form.querySelector('#is_homeowner').checked;
        data.in_group = form.querySelector('#in_group').checked;
        data.income_verifiable = form.querySelector('#income_verifiable').checked;

        setTimeout(() => {
            try {
                const t0 = performance.now();
                const features = preprocessInput(data);
                const prediction = predictEnsemble(features);
                const alternatives = prediction.approved ? [] : findAlternatives(data);
                const elapsedMs = performance.now() - t0;

                displayResults({
                    approved: prediction.approved,
                    probability: prediction.probability,
                    riskProbability: prediction.riskProbability,
                    highRiskFlag: prediction.highRiskFlag,
                    riskTier: prediction.riskTier,
                    confidence_pct: Math.round(prediction.probability * 1000) / 10,
                    alternatives: alternatives,
                    elapsedMs: elapsedMs
                });
            } catch (err) {
                console.error('Prediction error:', err);
                showToast('Error computing client-side prediction', true);
            } finally {
                submitBtn.disabled = false;
                btnText.style.display = 'inline';
                btnLoader.style.display = 'none';
            }
        }, 60);
    });
});
