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

function findAlternatives(userData) {
    let alternatives = [];

    const baseAmount = Math.max(1000, Math.round(Number(userData.loan_amount) || 5000));
    const baseTerm = parseInt(userData.term, 10) || 36;
    const baseYield = parseFloat(userData.lender_yield) || 0.15;

    let amounts = [];
    for (let amt = baseAmount; amt >= 1000; amt -= 500) {
        amounts.push(amt);
    }
    if (amounts[amounts.length - 1] !== 1000) amounts.push(1000);

    const otherTerm = (baseTerm === 36) ? 60 : 36;
    const searchTerms = [otherTerm, baseTerm];

    const rawYields = [
        baseYield, baseYield - 0.01, baseYield - 0.02,
        baseYield - 0.03, baseYield - 0.04, baseYield + 0.01, baseYield + 0.02
    ];

    let yields = [];
    let seen = new Set();
    for (let y of rawYields) {
        let yRounded = Math.round(y * 10000) / 10000;
        if (0.04 <= yRounded && yRounded <= 0.36 && !seen.has(yRounded)) {
            yields.push(yRounded);
            seen.add(yRounded);
        }
    }

    let iterations = 0;
    for (let term of searchTerms) {
        for (let amount of amounts) {
            let sameComboCount = 0;
            for (let yld of yields) {
                iterations += 1;
                if (iterations > 700) break;
                if (term === baseTerm && amount === baseAmount && Math.abs(yld - baseYield) < 0.001) continue;

                let scenario = { ...userData };
                scenario.loan_amount = amount;
                scenario.term = term;
                scenario.lender_yield = yld;
                scenario.monthly_payment = Math.round(computeMonthlyPayment(amount, yld + 0.01, term) * 100) / 100;

                try {
                    let dfHyp = preprocessInput(scenario);
                    let result = predictEnsemble(dfHyp);

                    if (result.approved && !result.highRiskFlag) {
                        alternatives.push({
                            amount: amount,
                            term: term,
                            yield: yld,
                            monthly_payment: scenario.monthly_payment,
                            probability: result.probability
                        });
                        sameComboCount += 1;
                        if (alternatives.length >= 3) return alternatives;
                        if (sameComboCount >= 1) break;
                    }
                } catch (e) {
                    continue;
                }
            }
        }
    }
    return alternatives;
}
