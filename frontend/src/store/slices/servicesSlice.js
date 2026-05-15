import { createSlice } from "@reduxjs/toolkit";

const initialState = {
    services: JSON.parse(localStorage.getItem("services")) || [],
    customFields: JSON.parse(localStorage.getItem("customFields")) || []
};

const servicesSlice = createSlice({
    name: "services",
    initialState,
    reducers: {
        /* ---------------- SERVICES ---------------- */

        addService: (state, action) => {
            state.services.push(action.payload);
            localStorage.setItem("services", JSON.stringify(state.services));
        },

        updateService: (state, action) => {
            const index = state.services.findIndex(
                (s) => s.id === action.payload.id
            );

            if (index !== -1) {
                state.services[index] = action.payload;
                localStorage.setItem("services", JSON.stringify(state.services));
            }
        },

        /* --------------- CUSTOM FIELDS --------------- */

        addCustomField: (state, action) => {
            state.customFields.push({
                id: Date.now(),
                label: action.payload.label,
                value: action.payload.value,
                isDefault: action.payload.isDefault || false
            });

            localStorage.setItem(
                "customFields",
                JSON.stringify(state.customFields)
            );
        },

        updateCustomField: (state, action) => {
            const index = state.customFields.findIndex(
                (f) => f.id === action.payload.id
            );

            if (index !== -1) {
                state.customFields[index] = action.payload;
                localStorage.setItem(
                    "customFields",
                    JSON.stringify(state.customFields)
                );
            }
        }
    }
});

export const {
    addService,
    updateService,
    addCustomField,
    updateCustomField
} = servicesSlice.actions;

export default servicesSlice.reducer;
