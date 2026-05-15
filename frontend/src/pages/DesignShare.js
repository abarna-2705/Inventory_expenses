import React, { useState, useEffect } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { Box, Typography, Button, Stack } from "@mui/material";
import purchaseorderTemplate from '../assets/images/purchase_order_template.png';
import poStyle1 from '../assets/images/style1.png';
import poStyle2 from '../assets/images/style2.png';
import poStyle3 from '../assets/images/style3.png';
import poStyle4 from '../assets/images/style4.png';

const DesignShare = () => {
    const [searchParams] = useSearchParams();
    const navigate = useNavigate();
    const poId = searchParams.get("poId");

    const handleCreateOwn = () => {
        navigate(`/user-defined-template/${poId}`);
    };

    const [images, setImages] = useState([]);
    const [loading, setLoading] = useState(true);


    const handlePreview = () => {
        navigate(`/purchase-order-template?poId=${poId}`);
    };

    const handlePreviewStyle1 = () => {
        navigate(`/user-template1?poId=${poId}`);
    }

    const handlePreviewStyle2 = () => {
        navigate(`/user-template2?poId=${poId}`);
    }

    const handlePreviewStyle3 = () => {
        navigate(`/purchaseOrderStyle3?poId=${poId}`);
    }

    const handlePreviewStyle4 = () => {
        navigate(`/purchaseOrderStyle4?poId=${poId}`);
    }

    const handleSelect = () => {
        console.log("Purchase Order template selected");
        // later → save to DB
    };

    const handleSelectImage = (imageType) => {
        console.log("Selected image type:", imageType);
    };

    if (!poId) {
        return (
            <Box sx={{ p: 4 }}>
                <Typography color="error">
                    No Purchase Order selected
                </Typography>
                <Button onClick={() => navigate("/purchase-orders")}>
                    Back to Purchase Orders
                </Button>
            </Box>
        );
    }

    return (
        <Box sx={{ p: 4 }}>
            <Typography variant="h5" mb={2}>
                Choose your Purchase Order Template
            </Typography>

            <Stack direction="row" spacing={4}>
                {/* PURCHASE ORDER TEMPLATE */}
                <Box
                    sx={{
                        width: 260,
                        height: "100%",
                        overflow: "hidden",
                        position: "relative",
                        boxShadow: 3,
                        cursor: "pointer",
                        "&:hover .overlay": { opacity: 1 }
                    }}
                >
                    <img
                        src={purchaseorderTemplate}
                        alt="Purchase Order Template"
                        width="100%"
                        height="100%"
                        style={{ objectFit: "cover" }}
                    />

                    {/* Hover Overlay */}
                    <Box
                        className="overlay"
                        sx={{
                            position: "absolute",
                            inset: 0,
                            bgcolor: "rgba(0,0,0,0.55)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            opacity: 0,
                            transition: "0.3s"
                        }}
                    >
                        <Stack spacing={2}>
                            <Button variant="contained" onClick={handlePreview}>
                                Preview
                            </Button>
                            
                        </Stack>
                    </Box>
                </Box>

                {/* USER TEMPLATE */}

                <Box
                    sx={{
                        width: 260,
                        height: "100%",
                        overflow: "hidden",
                        position: "relative",
                        boxShadow: 3,
                        cursor: "pointer",
                        "&:hover .overlay": { opacity: 1 }
                    }}
                >
                    <img
                        src={poStyle1}
                        alt="User Style 1 Template"
                        width="100%"
                        height="260px"
                        style={{ objectFit: "cover" }}
                    />

                    {/* Hover Overlay */}
                    <Box
                        className="overlay"
                        sx={{
                            position: "absolute",
                            inset: 0,
                            bgcolor: "rgba(0,0,0,0.55)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            opacity: 0,
                            transition: "0.3s"
                        }}
                    >
                        <Stack spacing={2}>
                            <Button variant="contained" onClick={handlePreviewStyle1}>
                                Preview
                            </Button>
                            
                        </Stack>
                    </Box>
                </Box>

                <Box
                    sx={{
                        width: 260,
                        height: "100%",
                        overflow: "hidden",
                        position: "relative",
                        boxShadow: 3,
                        cursor: "pointer",
                        "&:hover .overlay": { opacity: 1 }
                    }}
                >
                    <img
                        src={poStyle2}
                        alt="User Style 1 Template"
                        width="100%"
                        height="100%"
                        style={{ objectFit: "cover" }}
                    />

                    {/* Hover Overlay */}
                    <Box
                        className="overlay"
                        sx={{
                            position: "absolute",
                            inset: 0,
                            bgcolor: "rgba(0,0,0,0.55)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            opacity: 0,
                            transition: "0.3s"
                        }}
                    >
                        <Stack spacing={2}>
                            <Button variant="contained" onClick={handlePreviewStyle2}>
                                Preview
                            </Button>
                            
                        </Stack>
                    </Box>
                </Box>

                {/* <Box
                    sx={{
                        width: 260,
                        height: "100%",
                        borderRadius: 2,
                        overflow: "hidden",
                        position: "relative",
                        boxShadow: 3,
                        cursor: "pointer",
                        "&:hover .overlay": { opacity: 1 }
                    }}
                >
                    <img
                        src={poStyle3}
                        alt="User Style 1 Template"
                        width="100%"
                        height="100%"
                        style={{ objectFit: "cover" }}
                    />

                    <Box
                        className="overlay"
                        sx={{
                            position: "absolute",
                            inset: 0,
                            bgcolor: "rgba(0,0,0,0.55)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            opacity: 0,
                            transition: "0.3s"
                        }}
                    >
                        <Stack spacing={2}>
                            <Button variant="contained" onClick={handlePreviewStyle3}>
                                Preview
                            </Button>
                            <Button variant="outlined" color="inherit" onClick={handleSelect}>
                                Select
                            </Button>
                        </Stack>
                    </Box>
                </Box>

                <Box
                    sx={{
                        width: 260,
                        height: "100%",
                        borderRadius: 2,
                        overflow: "hidden",
                        position: "relative",
                        boxShadow: 3,
                        cursor: "pointer",
                        "&:hover .overlay": { opacity: 1 }
                    }}
                >
                    <img
                        src={poStyle4}
                        alt="User Style 4 Template"
                        width="100%"
                        height="100%"
                        style={{ objectFit: "cover" }}
                    />

                    <Box
                        className="overlay"
                        sx={{
                            position: "absolute",
                            inset: 0,
                            bgcolor: "rgba(0,0,0,0.55)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            opacity: 0,
                            transition: "0.3s"
                        }}
                    >
                        <Stack spacing={2}>
                            <Button variant="contained" onClick={handlePreviewStyle4}>
                                Preview
                            </Button>
                            <Button variant="outlined" color="inherit" onClick={handleSelect}>
                                Select
                            </Button>
                        </Stack>
                    </Box> 
                </Box> */}

                <Box
                    sx={{
                        width: 260,
                        height: "260px",
                        borderRadius: 2,
                        border: '2px dashed #999',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexDirection: 'column',
                        cursor: 'pointer',
                        transition: '0.3s',
                        '&:hover': {
                            bgcolor: '#f0f0f0',
                            borderColor: 'primary.main',
                            color: 'primary.main'
                        }
                    }}
                    onClick={handleCreateOwn}
                >
                    <Typography variant="h6" align="center" gutterBottom>
                        Create Custom Design
                    </Typography>
                    <Typography variant="body2" align="center" color="textSecondary" sx={{ px: 2 }}>
                        Drag & Drop builder to designs your own PO.
                    </Typography>
                </Box>

            </Stack>
        </Box>
    );
};

export default DesignShare;
