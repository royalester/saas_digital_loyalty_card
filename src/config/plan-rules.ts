/** Plan timing rules. Kept free of database code so the Terms page can quote them and never drift from what the app does. */
export const TRIAL_DAYS = 14;
/** Paid plans keep working this many days after they end. Trials end on time. */
export const GRACE_DAYS = 7;
/** Days after a plan or trial ends before stamping pauses for a shop that has more cards than the Free plan allows. */
export const STAMP_GRACE_DAYS = 30;
