import {
    Grid, 
    TextField,
    Typography,
    IconButton
}from '@mui/material';
import {
    CloseOutlined,
} from '@mui/icons-material';
import {
    SortableContext,
    verticalListSortingStrategy,
    useSortable
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import DragIndicatorIcon from "@mui/icons-material/DragIndicator";

const SortablePaymentTems = ({ term, index, onChange, onRemove }) => {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition
    } = useSortable({ id: term.id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition
    };

    return (
        <Grid
            ref={setNodeRef}
            style={style}
            container
            alignItems="center"
            sx={{ mb: 1 }}
        >
            {/* S.No */}
            <Grid item xs={1} md={1}>
                <Typography>{index + 1}.</Typography>
            </Grid>

            {/* Term text */}
            <Grid item xs={9} md={9}>
                <TextField
                    fullWidth
                    variant="standard"
                    value={term.text}
                    onChange={(e) => onChange(term.id, e.target.value)}
                    sx={{
                        "& input": {
                            borderBottom: "1px dotted #000",
                        },
                    }}
                />
            </Grid>

            {/* Drag handle */}
            <Grid item xs={1} md={1}>
                <IconButton {...listeners} {...attributes}>
                    <DragIndicatorIcon />
                </IconButton>
            </Grid>

            {/* Delete */}
            <Grid item xs={1} md={1}>
                <IconButton
                    color="error"
                    onClick={() => onRemove(term.id)}
                >
                    <CloseOutlined />
                </IconButton>
            </Grid>
        </Grid>
    );
};

export default SortablePaymentTems;