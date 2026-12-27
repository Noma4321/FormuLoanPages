const STATE_MAPPING = {
    'AK': 2, 'AL': 5, 'AR': 1, 'AZ': 5, 'CA': 6, 'CO': 6, 'CT': 2, 'DC': 2, 'DE': 2, 'FL': 2,
    'GA': 6, 'HI': 3, 'IA': 4, 'ID': 5, 'IL': 6, 'IN': 6, 'KS': 6, 'KY': 1, 'LA': 1, 'MA': 2,
    'MD': 6, 'ME': 4, 'MI': 5, 'MN': 6, 'MO': 5, 'MS': 1, 'MT': 6, 'NC': 6, 'ND': 4, 'NE': 6,
    'NH': 6, 'NJ': 2, 'NM': 5, 'NV': 1, 'NY': 2, 'OH': 6, 'OK': 6, 'OR': 5, 'PA': 1, 'RI': 1,
    'SC': 2, 'SD': 1, 'TN': 1, 'TX': 2, 'UT': 5, 'VA': 2, 'VT': 6, 'WA': 6, 'WI': 6, 'WV': 2, 'WY': 2
};

function computeMonthlyPayment(principal, annualRate, termMonths) {
    if (termMonths <= 0) return principal;
    const r = Math.max(annualRate, 0.001) / 12.0;
    const pow = Math.pow(1.0 + r, termMonths);
    return (principal * r * pow) / (pow - 1.0);
}

function engineerFeatures(userData) {
    let features = { ...userData };

    const numericKeys = [
        'term', 'lender_yield', 'listing_category', 'employment_duration',
        'credit_score_lower', 'credit_score_upper', 'debt_to_income',
        'current_credit_lines', 'revolving_balance', 'bankcard_utilization',
        'delinquencies_7y', 'amount_delinquent', 'public_records',
        'total_inquiries', 'inquiries_6m', 'total_trades',
        'trades_never_delinquent', 'available_credit', 'investors',
        'investment_friends_amount', 'recommendations', 'monthly_income',
        'loan_amount', 'monthly_payment'
    ];

    numericKeys.forEach(key => {
        const val = Number(features[key]);
        features[key] = Number.isFinite(val) ? val : 0;
    });

    features.is_homeowner = features.is_homeowner ? 1 : 0;
    features.in_group = features.in_group ? 1 : 0;
    features.income_verifiable = features.income_verifiable ? 1 : 0;

    features.CreditScoreMean = (features.credit_score_lower + features.credit_score_upper) / 2;

    const monthlyIncome = features.monthly_income > 0 ? features.monthly_income : 0.01;
    const loanAmt = features.loan_amount > 0 ? features.loan_amount : 1.0;

    features.LoanToIncome = features.loan_amount / monthlyIncome;
    features.PaymentToIncome = features.monthly_payment / monthlyIncome;

    if (features.trades_never_delinquent > 1) {
        features.trades_never_delinquent = features.trades_never_delinquent / 100;
    }

    const empStatus = features.employment_status || 'Other';
    const empStatuses = ['Full-time', 'Not employed', 'Other', 'Part-time', 'Retired', 'Self-employed'];
    for (let status of empStatuses) {
        features[`EmploymentStatus_${status}`] = (status === empStatus) ? 1 : 0;
    }

    const state = features.state || 'CA';
    const stateCluster = STATE_MAPPING[state] || 6;
    for (let i = 1; i <= 6; i++) {
        features[`StateCluster_${i}`] = (i === stateCluster) ? 1 : 0;
    }

    const catKey = String(Math.round(features.listing_category));
    const termKey = String(Math.round(features.term));
    const fallbackYield = (typeof DEFAULT_LENDER_YIELD !== 'undefined') ? DEFAULT_LENDER_YIELD : 0.181;
    features.LenderYield_mean_by_ListingCategory =
        (typeof YIELD_BY_CATEGORY !== 'undefined' && YIELD_BY_CATEGORY[catKey] !== undefined)
            ? YIELD_BY_CATEGORY[catKey] : fallbackYield;
    features.LenderYield_mean_by_Term =
        (typeof YIELD_BY_TERM !== 'undefined' && YIELD_BY_TERM[termKey] !== undefined)
            ? YIELD_BY_TERM[termKey] : fallbackYield;

    const cs = Math.max(features.CreditScoreMean, 300.0);
    const totalLimit = features.revolving_balance + features.available_credit;

    features.ScheduledRatio = (features.monthly_payment * features.term) / loanAmt;
    features.AvgInvestorTicket = features.loan_amount / (features.investors + 1.0);
    features.InvestorsPerK = features.investors / (loanAmt / 1000.0 + 1e-3);
    features.DelinqRate = features.delinquencies_7y / (features.total_trades + 1.0);
    features.InquiryRatio6m = features.inquiries_6m / (features.total_inquiries + 1.0);
    features.AvailToLoan = features.available_credit / loanAmt;
    features.RevToLoan = features.revolving_balance / loanAmt;
    features.UtilXDTI = features.bankcard_utilization * features.debt_to_income;
    features.YieldPerCredit = features.lender_yield / cs;
    features.MonthlySurplus = features.monthly_income - features.monthly_payment;
    features.YieldDiffCategory = features.lender_yield - features.LenderYield_mean_by_ListingCategory;
    features.YieldDiffTerm = features.lender_yield - features.LenderYield_mean_by_Term;
    features.TotalCreditLimit = totalLimit;
    features.ImpliedUtil = features.revolving_balance / (totalLimit + 1.0);

    return features;
}

function preprocessInput(userData) {
    return engineerFeatures(userData);
}

function findAlternatives(data) {
    const principal = Number(data.loan_amount);
    const rate = Number(data.lender_yield);
    const choices = [];
    const step = Math.max(500, Math.ceil(principal / 100000) * 500);
    if (!Number.isFinite(principal)) return [];
    for (let amount = principal; amount >= 1000; amount = Math.max(1000, amount - step)) {
        for (const term of [36, 60]) {
            for (const change of [0, -1, -2, -3, -4, 1, 2]) {
                const y = +(rate + change / 100).toFixed(4);
                if (y < .04 || y > .36 || (!change && amount === principal && term === +data.term)) continue;
                const monthly_payment = +computeMonthlyPayment(amount, y + .01, term).toFixed(2);
                const scenario = {...data, loan_amount:amount, term, lender_yield:y, monthly_payment};
                const result = predictEnsemble(preprocessInput(scenario));
                if (result.approved && !result.highRiskFlag) {
                    choices.push({amount, term, yield:y, monthly_payment, probability:result.probability});
                    break;
                }
            }
        }
        if (amount === 1000) break;
    }
    // Preserve the largest offers for each duration, then backfill sparse terms.
    const selected = [36,60].flatMap(t => choices.filter(c => c.term === t).slice(0,3));
    return [...new Set([...selected,...choices])].slice(0,6);
}