import {
    Box,
    Typography,
    FormControl,
    Select,
    MenuItem,
    Checkbox,
    FormControlLabel,
    Grid
} from "@mui/material";
import { useState } from "react";
import CustomTailwindSelect from "../components/CustomTailwindSelect";
import { InputLabel } from "@mui/material";

const Advancedoption = ({options, setOptions}) => {
    // const [options, setOptions] = useState({
    //     hsnView: "merge",
    //     displayUnit: "merge_with_name",
    //     taxSummary: "do_not_show",
    //     hidePlaceOfSupply: true,
    //     showHsnSummary: true,
    //     addOriginalImages: false,
    //     showThumbnails: false,
    //     fullWidthDescription: false,
    //     hideGroupSubtotal: false,
    //     showSkuInPo: false
    // });

    const handleChange = (key, value) => {
        setOptions((prev) => ({ ...prev, [key]: value }));
    };

    return (
        <Box sx={{ p: 3, borderRadius: 2, border: "1px solid #eee" }}>
            <Typography fontWeight={600} mb={2}>
                Advanced options
            </Typography>

            <Grid container spacing={2}>
                


                {/* Checkboxes */}
                <Grid item xs={12}>
                    <FormControlLabel
                        control={
                            <Checkbox
                                checked={options.hidePlaceOfSupply}
                                onChange={(e) =>
                                    handleChange(
                                        "hidePlaceOfSupply",
                                        e.target.checked
                                    )
                                }
                            />
                        }
                        label="Hide place/country of supply"
                    />

                    <FormControlLabel
                        control={
                            <Checkbox
                                checked={options.addOriginalImages}
                                onChange={(e) =>
                                    handleChange(
                                        "addOriginalImages",
                                        e.target.checked
                                    )
                                }
                            />
                        }
                        label="Add original images in line items"
                    />

                    <FormControlLabel
                        control={
                            <Checkbox
                                checked={options.addImageURL}
                                onChange={(e) =>
                                    handleChange(
                                        "addImageURL",
                                        e.target.checked
                                    )
                                }
                            />
                        }
                        label="Add Image Url in line items"
                    />

                    <FormControlLabel
                        control={
                            <Checkbox
                                checked={options.summarized_total}
                                onChange={(e) =>
                                    handleChange(
                                        "summarized_total",
                                        e.target.checked
                                    )
                                }
                            />
                        }
                        label="Show Summarized Total Quantity"
                    />

                    <FormControlLabel
                        control={
                            <Checkbox
                                checked={options.fullWidthDescription}
                                onChange={(e) =>
                                    handleChange(
                                        "fullWidthDescription",
                                        e.target.checked
                                    )
                                }
                            />
                        }
                        label="Show description in full width"
                    />

                </Grid>
            </Grid>
        </Box>
    );
};

export default Advancedoption;
