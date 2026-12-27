# FormuLoan (`formu.loan`)

Zero-backend client-side credit risk underwriting & counterfactual loan structuring, trained on real Prosper loan data.

- **Live App**: [https://formu.loan](https://formu.loan)
- **In-Browser Engine**: 3-model LightGBM ensemble (185 trees, 55 features, ~160 KB pure JavaScript, trained on 39,788 Prosper loans) delivering sub-millisecond local inference with exact financial amortization counterfactual search.
- **Prosper Credit Risk Study**: Full 55,071-loan resolved dataset (0 `MemberKey` borrower overlap across 44,320 unique borrowers, strict application-time feature whitelist) reaching **0.803 ROC-AUC**, **0.650 Default PR-AUC**, and **80.2% Default Precision** at **98.0% Completed-Loan Specificity** on the untouched 11,014-loan held-out test set.

*Created by Noam Malka and Omer Edri (Magshimim AI Final Project).*
