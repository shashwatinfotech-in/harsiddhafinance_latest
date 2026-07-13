export const NAME_REGEX = /^[A-Za-z\s'\-]+$/;
export const NAME_ERROR_MESSAGE = "Only alphabets, spaces, apostrophes, and hyphens are allowed.";

export const CUSTOMER_VALIDATION = {
    firstNameMax: 50,
    lastNameMax: 50,
    addressMax: 500,
    commentsMax: 1000
};

export const USER_VALIDATION = {
    firstNameMax: 50,
    lastNameMax: 50,
    usernameMax: 50
};

export const LOAN_VALIDATION = {
    remarksMax: 500,
    commentsMax: 1000,
    referenceNumberMax: 100
};

export const PAYMENT_VALIDATION = {
    remarksMax: 500,
    referenceNumberMax: 100
};

export const CAPITAL_VALIDATION = {
    remarksMax: 500
};

export const SETTINGS_VALIDATION = {
    companyNameMax: 100,
    fyPrefixMax: 10
};
