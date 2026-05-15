// src/pages/ServicesCharge.js
import React, { useState, useEffect } from "react";
import {
    TextField,
    Button,
    Grid,
    Typography,
    Box,
} from "@mui/material";
import { useDispatch } from "react-redux";
import { addService, updateService } from "../store/slices/servicesSlice";

const ServicesCharge = ({ onClose, onSubmit, editService  }) => {

    const dispatch = useDispatch();

    const [form, setForm] = useState({
        itemName: "",
        amount: "",
        gstRate: "",
    });

    useEffect(() => {
        if (editService) {
            setForm(editService);
        } else {
            setForm({ itemName: "", amount: "", gstRate: "" });
        }
    }, [editService]);

    const handleChange = (e) => {
        setForm({ ...form, [e.target.name]: e.target.value });
    };

    const handleSubmit = () => {
        if (!form.itemName || !form.gstRate) return;

        if (editService) {
            dispatch(updateService(form));
        }
        else {
            dispatch(
                addService({
                    id: Date.now(),
                    ...form
                })
            );
        }
        onClose();
    };

    return (
        <Box component="form" onSubmit={handleSubmit} sx={{ mt: 1 }}>
            <Typography variant="h6" sx={{ mb: 2 }}>
                {editService ? "Update Additional Charge" : "Create New Additional Charge"}
            </Typography>

            <Grid container spacing={2}>
                {/* Service Name */}
                <Grid item xs={12}>
                    <TextField
                        label="Item Name"
                        name="itemName"
                        fullWidth
                        value={form.itemName}
                        onChange={handleChange}
                        placeholder="Add Aditional Chargers"
                        required
                    />
                </Grid>

                {/* Rate */}
                <Grid item xs={12}>
                    <TextField
                        label="Amount"
                        fullWidth
                        type="number"
                        name="amount"
                        value={form.amount}
                        onChange={handleChange}
                        required
                        inputProps={{ min: 0 }}
                    />
                </Grid>

                {/* GST */}
                <Grid item xs={12}>
                    <TextField
                        label="GST RATE (%)"
                        fullWidth
                        type="number"
                        name="gstRate"
                        value={form.gstRate}
                        onChange={handleChange}
                        required
                        inputProps={{ min: 0 }}
                    />
                </Grid>

                {/* Buttons */}
                <Grid item xs={12} sx={{ display: "flex", justifyContent: "flex-end", gap: 1 }}>
                    <Button variant="outlined" color="secondary" onClick={onClose}>
                        Cancel
                    </Button>
                    <Button type="submit" variant="contained" color="primary">
                        {editService ? "Update" : "Create"}
                    </Button>
                </Grid>
            </Grid>
        </Box>
    );
};

export default ServicesCharge;
