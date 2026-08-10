import React, { useEffect, useState, useMemo } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import {
  Box,
  Paper,
  Typography,
  Button,
  Card,
  CardContent,
  TextField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  IconButton,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  Grid,
  Alert,
  Snackbar,
  Chip,
  Stack,
  FormControl,
  InputLabel,
  Select,
  MenuItem,
  Tooltip,
  CircularProgress,
  Autocomplete,
  Divider,
  Tabs,
  Tab,
  OutlinedInput,
  Checkbox,
  ListItemText,
  Pagination,
  InputAdornment,
  useMediaQuery,
  Menu,
} from '@mui/material';
import {
  Add as AddIcon,
  Edit as EditIcon,
  Delete as DeleteIcon,
  Close as CloseIcon,
  Refresh as RefreshIcon,
  Visibility as VisibilityIcon,
  KeyboardArrowDown as KeyboardArrowDownIcon,
  KeyboardArrowUp as KeyboardArrowUpIcon,
  SwapVert as SwapVertIcon,
  Check as CheckIcon,
} from '@mui/icons-material';
import { MapPin, Building2, Users, CheckCircle, ArrowUpRight, Search, Plus } from 'lucide-react';
import {
  fetchStates,
  fetchLocations,
  createLocation,
  updateLocation,
  deleteLocation,
  setFilters,
  clearError,
} from '../store/slices/locationSlice';
import { trendingUp as TrendingUpIcon, trendingDown as TrendingDownIcon } from '@mui/icons-material'; // Actually let's use Lucide for consistency
import { TrendingUp, TrendingDown } from 'lucide-react';

const CustomLocationIcon = ({ size = 24, color = "currentColor", ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    {...props}
  >
    <g fill="none" stroke={color} strokeWidth="1.5">
      <path d="M5 8.515C5 4.917 8.134 2 12 2s7 2.917 7 6.515c0 3.57-2.234 7.735-5.72 9.225a3.28 3.28 0 0 1-2.56 0C7.234 16.25 5 12.084 5 8.515Z" opacity="0.5" />
      <path d="M14 9a2 2 0 1 1-4 0a2 2 0 0 1 4 0Z" />
      <path strokeLinecap="round" d="M20.96 15.5c.666.602 1.04 1.282 1.04 2c0 2.485-4.477 4.5-10 4.5S2 19.985 2 17.5c0-.718.374-1.398 1.04-2" />
    </g>
  </svg>
);



const ViewLocationsIcon = ({ size = 24, color = "currentColor", ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    {...props}
  >
    <g fill="none" stroke={color} strokeWidth="1.5">
      <path strokeLinecap="round" d="M9 4.46A9.8 9.8 0 0 1 12 4c4.182 0 7.028 2.5 8.725 4.704C21.575 9.81 22 10.361 22 12c0 1.64-.425 2.191-1.275 3.296C19.028 17.5 16.182 20 12 20s-7.028-2.5-8.725-4.704C2.425 14.192 2 13.639 2 12c0-1.64.425-2.191 1.275-3.296A14.5 14.5 0 0 1 5 6.821" />
      <path d="M15 12a3 3 0 1 1-6 0a3 3 0 0 1 6 0Z" />
    </g>
  </svg>
);

const CustomEditIcon = ({ size = 24, color = "currentColor", ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    {...props}
  >
    <g fill="none" stroke={color} strokeWidth="1.5">
      <path strokeLinecap="round" d="M22 10.5V12c0 4.714 0 7.071-1.465 8.535C19.072 22 16.714 22 12 22s-7.071 0-8.536-1.465C2 19.072 2 16.714 2 12s0-7.071 1.464-8.536C4.93 2 7.286 2 12 2h1.5" opacity="0.5" />
      <path d="m17.3 2.806l-.648.65l-5.965 5.964c-.404.404-.606.606-.78.829q-.308.395-.524.848c-.121.255-.211.526-.392 1.068L8.412 13.9l-.374 1.123a.742.742 0 0 0 .94.939l1.122-.374l1.735-.579c.542-.18.813-.27 1.068-.392q.453-.217.848-.524c.223-.174.425-.376.83-.78l5.964-5.965l.649-.649A2.753 2.753 0 0 0 17.3 2.806Z" />
      <path d="M16.652 3.455s.081 1.379 1.298 2.595c1.216 1.217 2.595 1.298 2.595 1.298M10.1 15.588L8.413 13.9" opacity="0.5" />
    </g>
  </svg>
);

const CustomDeleteIcon = ({ size = 24, color = "currentColor", ...props }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width={size}
    height={size}
    viewBox="0 0 24 24"
    {...props}
  >
    <g fill="none" stroke={color} strokeWidth="1.5">
      <path strokeLinecap="round" d="M20.5 6h-17m15.333 2.5l-.46 6.9c-.177 2.654-.265 3.981-1.13 4.79s-2.195.81-4.856.81h-.774c-2.66 0-3.99 0-4.856-.81c-.865-.809-.953-2.136-1.13-4.79l-.46-6.9" />
      <path strokeLinecap="round" d="m9.5 11l.5 5m4.5-5l-.5 5" opacity="0.5" />
      <path d="M6.5 6h.11a2 2 0 0 0 1.83-1.32l.034-.103l.097-.291c.083-.249.125-.373.18-.479a1.5 1.5 0 0 1 1.094-.788C9.962 3 10.093 3 10.355 3h3.29c.262 0 .393 0 .51.019a1.5 1.5 0 0 1 1.094.788c.055.106.097.23.18.479l.097.291A2 2 0 0 0 17.5 6" opacity="0.5" />
    </g>
  </svg>
);

const LocationManagement = () => {
  const dispatch = useDispatch();
  const { locations, states, loading, error, filters } = useSelector((state) => state.locations);

  const [snackbar, setSnackbar] = useState({ open: false, message: '', severity: 'success' });
  const showMessage = (msg, severity = 'success') => setSnackbar({ open: true, message: msg, severity });
  const handleCloseSnackbar = () => setSnackbar({ ...snackbar, open: false });

  const [showViewDialog, setShowViewDialog] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingLocation, setEditingLocation] = useState(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [locationToDelete, setLocationToDelete] = useState(null);
  const [removedStationIds, setRemovedStationIds] = useState([]);
  const [addMode, setAddMode] = useState('single'); // 'single' or 'bulk'
  const [sortBy, setSortBy] = useState("state");
  const [sortOrder, setSortOrder] = useState("asc");

  const [groupBy, setGroupBy] = useState("none");

  const [filterState, setFilterState] = useState("");
  const [filterDivision, setFilterDivision] = useState("");
  const [filterStation, setFilterStation] = useState("");



  const [formData, setFormData] = useState({
    state: '',
    division: '',
    stations: [
      { stationName: '', stationCode: '' }
    ],
  });

  // New state for bulk/multi-mapping mode
  const [bulkFormData, setBulkFormData] = useState({
    state: '',
    divisions: [
      { name: '', stations: [{ stationName: '', stationCode: '' }] }
    ],
  });

  const [formErrors, setFormErrors] = useState({});
  const [selectedState, setSelectedState] = useState(null);
  const [showStateViewDialog, setShowStateViewDialog] = useState(false);

  // Get unique divisions from existing locations
  const existingDivisions = useMemo(() => {
    const divisionSet = new Set();
    locations.forEach(loc => {
      if (loc.division) {
        divisionSet.add(loc.division);
      }
    });
    return Array.from(divisionSet).sort();
  }, [locations]);

  // Get divisions mapped to states
  const divisionStateMapping = useMemo(() => {
    const mapping = {};
    locations.forEach(loc => {
      if (!mapping[loc.division]) {
        mapping[loc.division] = new Set();
      }
      mapping[loc.division].add(loc.state);
    });
    // Convert Sets to Arrays
    Object.keys(mapping).forEach(div => {
      mapping[div] = Array.from(mapping[div]);
    });
    return mapping;
  }, [locations]);

  useEffect(() => {
    dispatch(fetchStates());
    dispatch(fetchLocations());
  }, [dispatch]);

  const handleOpenAddDialog = () => {
    setEditingLocation(null);
    setAddMode('single');
    setRemovedStationIds([]);
    setFormData({
      state: '',
      division: '',
      stations: [
        { stationName: '', stationCode: '' }
      ],
    });
    setBulkFormData({
      state: '',
      divisions: [
        { name: '', stations: [{ stationName: '', stationCode: '' }] }
      ],
    });
    setFormErrors({});
    setDialogOpen(true);
  };

  const handleOpenEditDialog = (locationGroup) => {
    setEditingLocation(locationGroup[0]); // just store first for ID reference
    setFormData({
      state: locationGroup[0].state,
      division: locationGroup[0].division,
      stations: locationGroup.map(st => ({
        id: st.id,
        stationName: st.stationName,
        stationCode: st.stationCode
      }))
    });
    setFormErrors({});
    setDialogOpen(true);
  };



  const handleCloseDialog = () => {
    setDialogOpen(false);
    setEditingLocation(null);
    setAddMode('single');
    setRemovedStationIds([]);
    setFormData({
      state: '',
      division: '',
      stations: [
        { stationName: '', stationCode: '' }
      ],
    });
    setBulkFormData({
      state: '',
      divisions: [
        { name: '', stations: [{ stationName: '', stationCode: '' }] }
      ],
    });
    setFormErrors({});
  };

  const validateBulkForm = () => {
    const errors = {};

    if (!bulkFormData.state) {
      errors.state = 'State is required';
    }

    if (!bulkFormData.divisions || bulkFormData.divisions.length === 0) {
      errors.divisions = 'At least one division is required';
    } else {
      bulkFormData.divisions.forEach((division, dIdx) => {
        if (!division.name || division.name.trim().length < 2) {
          errors[`divisionName_${dIdx}`] = 'Division name must be at least 2 characters';
        }
        if (!division.stations || division.stations.length === 0) {
          errors[`divisionStations_${dIdx}`] = 'At least one station is required';
        } else {
          division.stations.forEach((station, sIdx) => {
            if (!station.stationName || station.stationName.trim().length < 2) {
              errors[`stationName_${dIdx}_${sIdx}`] = 'Station name must be at least 2 characters';
            }
            if (!station.stationCode || station.stationCode.trim().length < 2) {
              errors[`stationCode_${dIdx}_${sIdx}`] = 'Station code must be at least 2 characters';
            }
          });
        }
      });
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const validateForm = () => {
    const errors = {};

    if (!formData.state) {
      errors.state = 'State is required';
    }

    if (!formData.division || formData.division.trim().length < 2) {
      errors.division = 'Division must be at least 2 characters';
    }

    if (!formData.stations || formData.stations.length === 0) {
      errors.stations = 'At least one station is required';
    } else {
      formData.stations.forEach((station, index) => {
        if (!station.stationName || station.stationName.trim().length < 2) {
          errors[`stationName_${index}`] = 'Station name must be at least 2 characters';
        }

        if (!station.stationCode || station.stationCode.trim().length < 2) {
          errors[`stationCode_${index}`] = 'Station code must be at least 2 characters';
        }
      });
    }

    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };


  const handleSubmit = async () => {
    // Bulk/Multi-mapping mode
    if (addMode === 'bulk' && !editingLocation) {
      if (!validateBulkForm()) return;

      try {
        for (const division of bulkFormData.divisions) {
          for (const station of division.stations) {
            await dispatch(createLocation({
              state: bulkFormData.state,
              division: division.name.trim(),
              stationName: station.stationName,
              stationCode: station.stationCode,
            })).unwrap();
          }
        }

        handleCloseDialog();
        dispatch(fetchLocations());
      } catch (err) {
        showMessage(typeof err === 'string' ? err : (err?.message || 'Operation failed'), 'error');
      }
      return;
    }

    // Single mode (original logic)
    if (!validateForm()) return;

    try {
      for (const station of formData.stations) {
        if (station.id) { // existing station
          await dispatch(updateLocation({
            id: station.id,
            locationData: {
              state: formData.state || "",
              division: formData.division || "",
              stationName: station.stationName ?? "",
              stationCode: station.stationCode ?? "",
            }
          })).unwrap();
          handleCloseDialog();
          setShowStateViewDialog(false);
        } else { // new station
          await dispatch(createLocation({
            state: formData.state,
            division: formData.division,
            stationName: station.stationName,
            stationCode: station.stationCode,
          })).unwrap();
        }
      }
      for (const id of removedStationIds) {
        await dispatch(deleteLocation(id)).unwrap();
      }
      handleCloseDialog();
      dispatch(fetchLocations());
    } catch (err) {
      showMessage(typeof err === 'string' ? err : (err?.message || 'Operation failed'), 'error');
    }
  };

  const handleDeleteClick = (loc) => {
    setLocationToDelete(loc);
    setDeleteConfirmOpen(true);
  };


  const handleDelete = async () => {
    console.log(locationToDelete);
    if (!locationToDelete) return;

    try {
      await dispatch(deleteLocation(locationToDelete.id)).unwrap();
      setDeleteConfirmOpen(false);
      setLocationToDelete(null);
      dispatch(fetchLocations());
    } catch (err) {
      showMessage(err.message || 'Delete failed', 'error');
    }
  };
  const handleConfirmDelete = async () => {
    if (!locationToDelete) return;

    try {
      await dispatch(deleteLocation(locationToDelete.id)).unwrap();
      setDeleteConfirmOpen(false);

      // Refresh the locations list
      await dispatch(fetchLocations());

      // Update the selectedState to remove the deleted location from the dialog view
      if (selectedState && selectedState.locations) {
        const updatedLocations = selectedState.locations.filter(loc => loc.id !== locationToDelete.id);
        if (updatedLocations.length > 0) {
          setSelectedState(prev => ({
            ...prev,
            locations: updatedLocations
          }));
        } else {
          // Close the dialog if no locations left
          setShowStateViewDialog(false);
          setSelectedState(null);
        }
      }

      setLocationToDelete(null);
      showMessage("Location Deleted Successfully", "success");
    } catch (err) {
      console.error('Delete failed:', err);
      showMessage("Delete failed", "error");
    }
  };


  const addStation = (divisionIndex) => {
    if (addMode === 'bulk') {
      const divisions = bulkFormData.divisions.map((div, i) =>
        i === divisionIndex
          ? { ...div, stations: [...div.stations, { stationName: '', stationCode: '' }] }
          : div
      );
      setBulkFormData({ ...bulkFormData, divisions });
    } else {
      setFormData({
        ...formData,
        stations: [...formData.stations, { stationName: '', stationCode: '' }]
      });
    }
  };

  const removeStation = (divisionIndex, stationIndex) => {
    if (addMode === 'bulk') {
      const divisions = bulkFormData.divisions.map((div, i) => {
        if (i !== divisionIndex) return div;
        const stations = div.stations.filter((_, si) => si !== stationIndex);
        return { ...div, stations };
      });
      setBulkFormData({ ...bulkFormData, divisions });
    } else {
      const station = formData.stations[stationIndex];
      if (station.id) {
        setRemovedStationIds(prev => [...prev, station.id]);
      }
      const stations = [...formData.stations];
      stations.splice(stationIndex, 1);
      setFormData({ ...formData, stations });
    }
  };

  const updateBulkStation = (divisionIndex, stationIndex, field, value) => {
    const divisions = bulkFormData.divisions.map((div, i) => {
      if (i !== divisionIndex) return div;
      const stations = div.stations.map((st, si) =>
        si === stationIndex ? { ...st, [field]: value } : st
      );
      return { ...div, stations };
    });
    setBulkFormData({ ...bulkFormData, divisions });
  };

  const addDivision = () => {
    setBulkFormData({
      ...bulkFormData,
      divisions: [...bulkFormData.divisions, { name: '', stations: [{ stationName: '', stationCode: '' }] }]
    });
  };

  const removeDivision = (index) => {
    const divisions = bulkFormData.divisions.filter((_, i) => i !== index);
    setBulkFormData({ ...bulkFormData, divisions });
  };

  const updateDivisionName = (index, value) => {
    const divisions = bulkFormData.divisions.map((div, i) =>
      i === index ? { ...div, name: value } : div
    );
    setBulkFormData({ ...bulkFormData, divisions });
  };



  const handleFilterChange = (field, value) => {
    if (field === 'state') {
      // Reset dependent filters when state changes so stale values do not hide results.
      dispatch(setFilters({ state: value, division: '', station_name: '' }));
      return;
    }

    if (field === 'division') {
      // Reset station filter when division changes.
      dispatch(setFilters({ division: value, station_name: '' }));
      return;
    }

    dispatch(setFilters({ [field]: value }));
  };

  const handleRefresh = () => {
    dispatch(fetchLocations());
  };

  const filteredLocations = locations.filter((location) => {
    const matchesState = !filters.state || location.state === filters.state;
    const matchesDivision = !filters.division ||
      location.division.toLowerCase() === filters.division.toLowerCase();
    const matchesStationName = !filters.station_name ||
      location.stationName.toLowerCase() === filters.station_name.toLowerCase();

    const matchesSearch = !filters.search ||
      location.state.toLowerCase().includes(filters.search.toLowerCase()) ||
      location.division.toLowerCase().includes(filters.search.toLowerCase()) ||
      location.stationName.toLowerCase().includes(filters.search.toLowerCase()) ||
      location.stationCode.toLowerCase().includes(filters.search.toLowerCase());

    return matchesState && matchesDivision && matchesStationName && matchesSearch;
  });

  const sortedLocations = [...filteredLocations].sort((a, b) => {
    let first, second;

    switch (sortBy) {
      case "state":
        first = a.state;
        second = b.state;
        break;

      case "division":
        first = a.division;
        second = b.division;
        break;

      case "station":
        first = a.stationName;
        second = b.stationName;
        break;

      case "stationCode":
        first = a.stationCode;
        second = b.stationCode;
        break;

      default:
        return 0;
    }

    return sortOrder === "asc"
      ? first.localeCompare(second)
      : second.localeCompare(first);
  });

  const locationsByState = useMemo(() => {
    return locations.reduce((acc, loc) => {
      const stateName = loc.state;
      if (!acc[stateName]) {
        acc[stateName] = [];
      }
      acc[stateName].push(loc);
      return acc;
    }, {});
  }, [locations]);

  const [page, setPage] = useState(1);
  const [stateSearch, setStateSearch] = useState('');
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const handlePageChange = (event, value) => {
    setPage(value);
  };

  const handleStateSearchChange = (e) => {
    setStateSearch(e.target.value);
    setPage(1);
  };

  const [viewPage, setViewPage] = useState(1);
  const [viewItemsPerPage, setViewItemsPerPage] = useState(10);
  const [expandedViewRows, setExpandedViewRows] = useState({});
  const [viewSortBy, setViewSortBy] = useState('state');
  const [viewSortOrder, setViewSortOrder] = useState('asc');
  const [sortMenuAnchor, setSortMenuAnchor] = useState(null);

  const toggleViewRowExpansion = (rowKey) => {
    setExpandedViewRows((prev) => ({
      ...prev,
      [rowKey]: !prev[rowKey],
    }));
  };

  useEffect(() => {
    setViewPage(1);
  }, [filters]);

  const summaryLocations = useMemo(() => {
    if (!filters.state) return locations;
    return locations.filter(loc => loc.state === filters.state);
  }, [locations, filters.state]);

  const filteredStates = useMemo(() => {
    const groupedByState = summaryLocations.reduce((acc, loc) => {
      if (!acc[loc.state]) {
        acc[loc.state] = [];
      }
      acc[loc.state].push(loc);
      return acc;
    }, {});

    const entries = Object.entries(groupedByState);
    const search = stateSearch.toLowerCase();
    if (!search) return entries;
    return entries.filter(([state, locs]) =>
      state.toLowerCase().includes(search) ||
      locs.some(loc =>
        loc.stationName.toLowerCase().includes(search) ||
        loc.stationCode.toLowerCase().includes(search)
      )
    );
  }, [summaryLocations, stateSearch]);

  const filterDivisions = useMemo(() => {
    const deps = filters.state
      ? locations.filter(loc => loc.state === filters.state)
      : locations;
    return [...new Set(deps.map(loc => loc.division))].sort();
  }, [locations, filters.state]);

  const filterStations = useMemo(() => {
    let deps = locations;
    if (filters.state) deps = deps.filter(loc => loc.state === filters.state);
    if (filters.division) deps = deps.filter(loc => loc.division === filters.division);
    return [...new Set(deps.map(loc => loc.stationName))].sort();
  }, [locations, filters.state, filters.division]);

  const [dialogFilters, setDialogFilters] = useState({
    division: '',
    station: ''
  });
  const [expandedDialogRows, setExpandedDialogRows] = useState({});
  const isDialogMobile = useMediaQuery('(max-width:900px)');
  const isUltraCompactMobile = useMediaQuery('(max-width:400px)');

  const dialogFilteredLocations = useMemo(() => {
    if (!selectedState?.locations) return [];
    return selectedState.locations.filter(loc => {
      const matchesDivision = !dialogFilters.division || loc.division === dialogFilters.division;
      const matchesStation = !dialogFilters.station || loc.stationName === dialogFilters.station;
      return matchesDivision && matchesStation;
    });
  }, [selectedState, dialogFilters]);

  const dialogDivisions = useMemo(() => {
    if (!selectedState?.locations) return [];
    return [...new Set(selectedState.locations.map(loc => loc.division))];
  }, [selectedState]);

  const dialogStates = useMemo(() => {
    if (!selectedState?.locations) return [];
    return [...new Set(locations.map(loc => loc.state))];
  }, [locations, selectedState]);

  const dialogStations = useMemo(() => {
    if (!selectedState?.locations) return [];
    return [...new Set(selectedState.locations
      .filter(loc => !dialogFilters.division || loc.division === dialogFilters.division)
      .map(loc => loc.stationName))];
  }, [selectedState, dialogFilters.division]);

  const dialogGroupedLocations = useMemo(() => {
    return Object.values(
      dialogFilteredLocations.reduce((acc, loc) => {
        const key = `${loc.state}_${loc.division}`;
        acc[key] = acc[key] || [];
        acc[key].push(loc);
        return acc;
      }, {})
    );
  }, [dialogFilteredLocations]);

  const dialogMobileRows = useMemo(() => {
    return dialogGroupedLocations.flatMap((group) =>
      group.map((loc, index) => ({
        loc,
        group,
        rowKey: loc.id || `${loc.state}_${loc.division}_${loc.stationCode}_${index}`
      }))
    );
  }, [dialogGroupedLocations]);

  useEffect(() => {
    setExpandedDialogRows({});
  }, [showStateViewDialog, dialogFilters.division, dialogFilters.station, selectedState]);

  const toggleDialogRowExpansion = (rowKey) => {
    setExpandedDialogRows((prev) => ({
      ...prev,
      [rowKey]: !prev[rowKey]
    }));
  };

  // Group locations by division (for showing division presence across states)
  const locationsByDivision = useMemo(() => {
    return locations.reduce((acc, loc) => {
      const divisionName = loc.division;
      if (!acc[divisionName]) {
        acc[divisionName] = { states: new Set(), locations: [] };
      }
      acc[divisionName].states.add(loc.state);
      acc[divisionName].locations.push(loc);
      return acc;
    }, {});
  }, [locations]);

  const uniqueDivisionsCount = Object.keys(locationsByDivision).length;

  const grouped = filteredLocations.reduce((acc, loc) => {
    const key = `${loc.state}__${loc.division}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(loc);
    return acc;
  }, {});

  const sortedViewGroups = useMemo(() => {
    const getSortValue = (group) => {
      const first = group[0];
      switch (viewSortBy) {
        case 'division': return first.division || '';
        case 'station': return first.stationName || '';
        case 'stationCode': return first.stationCode || '';
        default: return first.state || '';
      }
    };
    const arr = Object.values(grouped);
    arr.sort((a, b) => {
      const cmp = getSortValue(a).localeCompare(getSortValue(b));
      return viewSortOrder === 'asc' ? cmp : -cmp;
    });
    return arr;
  }, [grouped, viewSortBy, viewSortOrder]);

  const paginatedViewGroups = useMemo(() => {
    return sortedViewGroups.slice((viewPage - 1) * viewItemsPerPage, viewPage * viewItemsPerPage);
  }, [sortedViewGroups, viewPage, viewItemsPerPage]);

  const statCardColors = ['#ffae1f', '#5D87FF', '#FA896B', '#13DEB9', '#49BEFF'];

  const StatCard = ({ title, value, icon, cornerPatternColor = '#ffae1f' }) => {
    return (
      <Card
        elevation={0}
        sx={{
          height: '100%',
          minHeight: '100px',

          bgcolor: '#0085db',
          color: 'white',
          borderRadius: '24px',
          position: 'relative',
          overflow: 'hidden',
          transition: 'all 0.3s ease',
          '&:hover': {
            transform: 'translateY(-4px)',
            boxShadow: '0 12px 24px rgba(0, 133, 219, 0.3)',
          },
        }}
      >
        <Box
          sx={{
            position: 'absolute',
            top: 0,
            right: 0,
            width: '110px',
            pointerEvents: 'none',
          }}
        >
          <svg width="110" height="110" viewBox="0 0 110 110" fill="none" style={{ position: 'absolute', top: -10, right: -10, opacity: 0.15 }}>
            <path d="M110 0C110 0 90 5 70 30C50 55 50 85 70 100C90 115 110 110 110 110V0Z" fill="white" />
          </svg>
          <svg width="90" height="100" viewBox="0 0 90 100" fill="none" style={{ position: 'absolute', top: 0, right: 0 }}>
            <path d="M90 0C90 0 75 0 60 15C45 30 45 60 60 80C75 100 90 100 90 100V0Z" fill={cornerPatternColor} />
            <path d="M90 0C90 0 80 5 70 20C60 35 60 55 70 70C80 85 90 85 90 85V0Z" fill="white" opacity="0.1" />
          </svg>
        </Box>

        <CardContent
          sx={{
            position: 'relative',
            zIndex: 1,
            p: '24px',
            display: 'flex',
            justifyContent: 'center',
            flexDirection: 'column',
            '@media (max-width:600px)': {
              pl: '15px',
              pb: '0px',
              pt: '25px',
              pr: '10px',
            },
          }}
        >
          {/* On mobile: icon + (value & title) in one row */}
          <Box
            sx={{
              display: 'flex',
              flexDirection: { xs: 'row', sm: 'column' },
              alignItems: { xs: 'center', sm: 'flex-start' },
              gap: { xs: '10px', sm: 0 },
              mt: { xs: 'auto', sm: 0 },
              height: { xs: '100%', sm: 'auto' },
            }}
          >
            {/* Icon Box */}
            <Box
              sx={{
                width: { xs: 36, sm: 44 },
                height: { xs: 36, sm: 44 },
                borderRadius: '12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                bgcolor: 'transparent',
                border: '2px solid rgba(255,255,255,1)',
                flexShrink: 0,
                mb: { xs: 0, sm: 4 },
                '& svg': { fontSize: 24, color: 'white' },
              }}
            >
              {icon}
            </Box>

            {/* Value + Title stacked, but beside icon on mobile */}
            <Box
              sx={{
                mt: { xs: 0, sm: 'auto' },
              }}
            >
              <Typography
                sx={{
                  fontWeight: 600,
                  fontSize: { xs: '20px', sm: '30px' },
                  lineHeight: 1,
                  mb: 0.5,
                }}
              >
                {value}
              </Typography>
              <Typography
                variant="body2"
                sx={{
                  opacity: 0.85,
                  fontWeight: 400,
                  fontSize: { xs: '11px', sm: '16px' },
                  lineHeight: 1.2,
                }}
              >
                {title}
              </Typography>
            </Box>
          </Box>
        </CardContent>
      </Card>
    );
  };

  const metrics = [
    {
      title: 'Total Locations',
      value: locations.length,
      icon: <CustomLocationIcon size={24} color="white" />,
      colorType: statCardColors[0],
    },
    {
      title: 'Covered States',
      value: Object.keys(locationsByState).length,
      icon: <Building2 size={22} />,
      colorType: statCardColors[1],
    },
    {
      title: 'Divisions',
      value: uniqueDivisionsCount,
      icon: <Users size={22} />,
      colorType: statCardColors[2],
    },
    {
      title: 'Total Registry',
      value: states.length,
      icon: <CheckCircle size={22} />,
      colorType: statCardColors[3],
    },
    {
      title: 'Filtered Result',
      value: filteredLocations.length,
      icon: <CustomLocationIcon size={24} color="white" />,
      colorType: statCardColors[4],
    },
  ];

  return (
    <Box sx={{ p: { xs: 2, lg: 4 }, minHeight: '100vh', backgroundColor: 'transparent' }}>
      {/* Header Section */}
      <Box sx={{
        display: 'flex',
        flexDirection: { xs: 'column', md: 'row' },
        justifyContent: 'space-between',
        alignItems: { xs: 'flex-start', md: 'center' },
        gap: { xs: 3, md: 2 },
        mb: { xs: 4, md: 2 }
      }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: { xs: 2, md: 3 }, pb: { xs: 0, md: 4 }, backgroundColor: 'transparent' }}>
          <Box
            component="img"
            src="/assets/loccartoon.png"
            sx={{
              width: { xs: 80, md: 120 },
              height: { xs: 80, md: 120 },
              p: 0,
              backgroundColor: 'transparent',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              objectFit: 'contain'
            }}
          />
          <Box>
            <Typography
              variant="h4"
              sx={{
                fontWeight: 700,
                color: '#2A3547',
                lineHeight: 1.2,
                fontSize: {
                  xs: '22px',      // 320px - 400px → ~17.6px
                  sm: '1.5rem',      // 400px+ → original
                  md: '2.125rem'     // desktop → original
                },
                textTransform: 'uppercase'
              }}
            >
              LOCATION MANAGEMENT
            </Typography>
            <Typography
              variant="body1"
              sx={{
                color: '#5A6A85',
                fontFamily: "'Plus Jakarta Sans', sans-serif",
                fontWeight: 500,
                mt: 0.5,
                fontSize: { xs: '0.875rem', md: '1rem' },
                opacity: 0.8
              }}
            >
              Manage and monitor inventory distribution points across all regions
            </Typography>
          </Box>
        </Box>
        <Box sx={{
          display: 'flex',
          gap: 2.5,
          width: { xs: '100%', md: 'auto' },
          justifyContent: { xs: 'flex-start', md: 'flex-end' },
          alignItems: { md: 'start' }
        }}>
          <Button
            variant="contained"
            startIcon={<Plus size={20} />}
            onClick={handleOpenAddDialog}
            sx={{
              borderRadius: '12px',
              px: { xs: 2, md: 3.5 },
              py: 1.5,
              backgroundColor: '#0085db',
              boxShadow: '0 8px 16px rgba(0, 133, 219, 0.25)',
              flex: { xs: 1, md: 'none' },
              '&:hover': { backgroundColor: '#006bbd', transform: 'translateY(-2px)' },
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '15px',
              padding: { sm: 1, md: 1.5 }
            }}
          >
            Add Location
          </Button>
          <Button
            variant="contained"
            startIcon={<ViewLocationsIcon size={20} />}
            onClick={() => setShowViewDialog(true)}
            sx={{
              borderRadius: '12px',
              px: { xs: 2, md: 3.5 },
              py: 1.5,
              backgroundColor: '#FFFFFF',
              color: '#2A3547',
              border: '1px solid #EAEFF4',
              boxShadow: '0 8px 16px rgba(42, 53, 71, 0.05)',
              flex: { xs: 1, md: 'none' },
              '&:hover': { backgroundColor: '#F9FAFB', transform: 'translateY(-2px)' },
              textTransform: 'none',
              fontWeight: 600,
              fontSize: '15px',
              padding: { sm: 1, md: 1.5 }
            }}
          >
            View Locations
          </Button>
        </Box>
      </Box>

      {error && (
        <Alert severity="error" sx={{ mb: 3, borderRadius: '16px', border: '1px solid rgba(239, 68, 68, 0.2)' }} onClose={() => dispatch(clearError())}>
          {error}
        </Alert>
      )}

      {/* Summary Metrics Cards */}
      {/* Summary Metrics Cards */}
      <Grid container spacing={{ xs: 1.5, sm: 2, md: 3 }} sx={{ mb: 6, gap: { lg: 4 } }} justifyContent="start">
        {metrics.map((metric, idx) => (
          <Grid
            item
            xs={6}      // mobile: 2 per row
            sm={4}      // tablet: 3 per row  ← ADD THIS
            md={2}      // desktop: 3 per row (adjust as needed)
            lg={2}
            sx={{
              // Center the last card if it's alone on a row
              ...(metrics.length % 2 !== 0 && idx === metrics.length - 1 && {
                marginLeft: { xs: '0', sm: 0 },
                marginRight: { xs: '0', sm: 0 },
              }),
            }}
          >
            <StatCard
              title={metric.title}
              value={metric.value}
              icon={metric.icon}
              cornerPatternColor={metric.colorType}
            />
          </Grid>
        ))}
      </Grid>

      {/* Main Content Section */}
      <Box
        sx={{
          backgroundColor: 'transparent',
          borderRadius: '16px',
          p: 4,
          border: '1px solid rgba(255, 255, 255, 0.4)'
        }}
        className="mesh-surface"
      >
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 4 }}>
          <Typography variant="h5" sx={{ fontWeight: 700, color: '#2A3547', textTransform: 'uppercase', fontSize: { xs: '1.125rem', sm: '1.5rem' } }}>
            SUMMARY BY STATE/UT
          </Typography>
          <Typography sx={{ color: '#5A6A85', fontSize: '14px', fontWeight: 500 }}>
            {filteredStates.length} Regions
          </Typography>
        </Box>

        <Box sx={{ mb: 4 }}>
          <Grid container spacing={3}>
            <Grid item xs={12} md={7}>
              <TextField
                fullWidth
                variant="outlined"
                placeholder="Search by state or station..."
                value={stateSearch}
                onChange={handleStateSearchChange}
                InputProps={{
                  startAdornment: <Box sx={{ color: '#5A6A85', mr: 2, display: 'flex' }}><Search size={20} /></Box>
                }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: '12px',
                    backgroundColor: '#ffffff',
                    height: '48px'
                  }
                }}
              />
            </Grid>
            <Grid item xs={12} md={5}>
              <Autocomplete
                fullWidth
                options={states}
                value={filters.state || null}
                onChange={(e, newValue) => {
                  handleFilterChange('state', newValue || '');
                  setPage(1);
                }}
                openOnFocus
                disablePortal={false}
                isOptionEqualToValue={(option, value) => option === value}
                slotProps={{
                  popper: {
                    sx: {
                      zIndex: 2500,
                    },
                  },
                  paper: {
                    sx: {
                      color: '#1E293B',
                      mt: 0.5,
                      borderRadius: '12px',
                      border: '1px solid #E2E8F0',
                      boxShadow: '0 10px 30px rgba(15, 23, 42, 0.18)',
                      '& .MuiAutocomplete-option': {
                        color: '#1E293B',
                        WebkitTextFillColor: '#1E293B',
                      },
                    },
                  },
                }}
                ListboxProps={{
                  style: {
                    maxHeight: 260,
                    WebkitOverflowScrolling: 'touch',
                    touchAction: 'pan-y',
                  },
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder="Select State"
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        borderRadius: '12px',
                        backgroundColor: '#ffffff',
                        height: '48px'
                      },
                      '& .MuiInputBase-input': {
                        color: '#1E293B',
                        WebkitTextFillColor: '#1E293B',
                      },
                      '& .MuiSvgIcon-root': { color: '#475569' },
                    }}
                  />
                )}
              />
            </Grid>
            {/* <Grid item xs={12} md={3}>
              <Autocomplete
                fullWidth
                options={filterDivisions}
                value={filters.division || null}
                onChange={(e, newValue) => handleFilterChange('division', newValue || '')}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder="Select Division"
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        borderRadius: '12px',
                        backgroundColor: '#ffffff',
                        height: '48px'
                      }
                    }}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} md={3}>
              <Autocomplete
                fullWidth
                options={filterStations}
                value={filters.station_name || null}
                onChange={(e, newValue) => handleFilterChange('station_name', newValue || '')}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder="Select Station"
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        borderRadius: '12px',
                        backgroundColor: '#ffffff',
                        height: '48px'
                      }
                    }}
                  />
                )}
              />
            </Grid> */}
          </Grid>
        </Box>

        <Grid container spacing={3}>
          {filteredStates.slice((page - 1) * itemsPerPage, page * itemsPerPage).map(([state, locs]) => (
            <Grid item xs={12} sm={6} md={4} key={state}>
              <Box
                onClick={() => {
                  setSelectedState({ state, locations: locs });
                  const search = stateSearch.toLowerCase().trim();
                  const isStationSearch = search && !state.toLowerCase().includes(search);
                  const matchedStation = isStationSearch
                    ? (locs.find(loc => loc.stationName.toLowerCase().includes(search))?.stationName || '')
                    : '';
                  setDialogFilters({ division: '', station: matchedStation });
                  setShowStateViewDialog(true);
                }}
                sx={{
                  height: '100%',
                  position: 'relative',
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'row',
                  gap: '12px',
                  p: 3,
                  pt: 4,
                  backgroundColor: '#FFF5F2',
                  borderRadius: '24px',
                  border: '1px solid #cce3ff',
                  cursor: 'pointer',
                  boxShadow: '0 4px 6px -1px rgba(0, 133, 219, 0.05)',
                  transition: 'all 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                  '&:hover': {
                    transform: 'translateY(-6px)',
                    boxShadow: '0 20px 25px -5px rgba(0, 133, 219, 0.15)',
                    borderColor: '#0085db'
                  }
                }}
              >
                {/* Wavy Background Pattern (Top Right) */}
                <Box
                  sx={{
                    position: 'absolute',
                    top: 0,
                    right: 0,
                    width: '100px',
                    height: '100px',
                    pointerEvents: 'none',
                    opacity: 0.6
                  }}
                >
                  <svg width="100" height="100" viewBox="0 0 100 100" fill="none">
                    <path
                      d="M100 0C100 0 85 5 70 25C55 45 55 75 70 90C85 105 100 100 100 100V0Z"
                      fill="#49BEFF"
                      opacity="0.2"
                    />
                    <path
                      d="M100 0C100 0 90 2 80 15C70 28 70 48 80 60C90 72 100 72 100 72V0Z"
                      fill="#49BEFF"
                      opacity="0.1"
                    />
                  </svg>
                </Box>

                {/* Icon Circle */}
                <Box sx={{
                  width: 52,
                  height: 52,
                  backgroundColor: '#0085db',
                  borderRadius: '50%',
                  color: 'white',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  mb: 4,
                  boxShadow: '0 8px 16px rgba(93, 135, 255, 0.2)'
                }}>
                  <CustomLocationIcon size={26} color="white" />
                </Box>
                <Box>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                    <Typography sx={{ fontWeight: 800, color: '#2A3547', fontSize: '18px' }}>
                      {state}
                    </Typography>
                  </Box>

                  <Typography sx={{ color: '#5A6A85', fontSize: '13px', fontWeight: 600, letterSpacing: '0.5px' }}>
                    STATIONS: {locs.length}
                  </Typography>
                </Box>


              </Box>
            </Grid>
          ))}
        </Grid>

        {filteredStates.length > 0 && (
          <Box sx={{ mt: 4, display: 'flex', justifyContent: 'end', alignItems: 'center', gap: 3, flexWrap: 'wrap' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              <Typography variant="body2" sx={{ color: '#64748B', fontWeight: 600 }}>
                Rows per page:
              </Typography>
              <Select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(e.target.value);
                  setPage(1);
                }}
                size="small"
                sx={{
                  height: '32px',
                  borderRadius: '8px',
                  backgroundColor: 'white',
                  fontSize: '13px',
                  fontWeight: 600,
                  '& .MuiSelect-select': {
                    color: '#1E293B',
                    WebkitTextFillColor: '#1E293B',
                  },
                  '& .MuiSvgIcon-root': { color: '#475569' },
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E2E8F0' },
                  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#0085db' },
                }}
              >
                {[5, 10, 50, 100].map(option => (
                  <MenuItem key={option} value={option} sx={{ fontSize: '13px', fontWeight: 600 }}>
                    {option}
                  </MenuItem>
                ))}
              </Select>
            </Box>

            <Pagination
              count={Math.ceil(filteredStates.length / itemsPerPage)}
              page={page}
              onChange={handlePageChange}
              color="primary"
              sx={{
                '& .MuiPaginationItem-root': {
                  borderRadius: '8px',
                  fontWeight: 600
                }
              }}
            />
          </Box>
        )}
      </Box>

      {/* View Locations Dialog */}
      <Dialog
        open={showViewDialog}
        onClose={() => setShowViewDialog(false)}
        maxWidth="lg"
        fullWidth
        PaperProps={{
          className: 'mesh-surface',
          sx: { backgroundColor: 'transparent', borderRadius: '24px' }
        }}
      >
        <DialogTitle sx={{ m: 0, p: 3, pr: 8, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{
            width: { xs: '42px', sm: '50px' },
            height: { xs: '33px', sm: '50px' },
            borderRadius: '50%',
            backgroundColor: '#5D87FF',
            color: 'white',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 8px 16px rgba(93, 135, 255, 0.15)'
          }}>
            <CustomLocationIcon size={24} color="white" />
          </Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 700, color: '#2A3547', fontSize: { xs: '22px' } }}>
              View All Locations
            </Typography>
            <Typography variant="body2" sx={{ color: '#5A6A85', fontWeight: 500, fontSize: { xs: '13px' } }}>
              Complete listing of all registered locations and stations
            </Typography>
          </Box>
          <IconButton
            aria-label="close"
            onClick={() => setShowViewDialog(false)}
            sx={{
              position: 'absolute',
              right: 24,
              top: 24,
              color: '#5A6A85',
              border: '1px solid #EAEFF4',
              borderRadius: '12px',
              '&:hover': {
                backgroundColor: '#F9FAFB',
                color: '#2A3547',
                borderColor: '#5D87FF'
              }
            }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent sx={{ p: 4, padding: { xs: '15px' } }}>
          {/* Filters in View Dialog */}
          <Grid container spacing={2} sx={{ mb: 4 }}>
            <Grid item xs={12} sm={6} md={3}>
              <TextField
                fullWidth
                placeholder="Search..."
                value={filters.search}
                onChange={(e) => handleFilterChange('search', e.target.value)}
                InputProps={{ startAdornment: <Search size={18} style={{ marginRight: 8, color: '#94A3B8' }} /> }}
                sx={{
                  '& .MuiOutlinedInput-root': {
                    borderRadius: '12px',
                    backgroundColor: '#ffffff',
                    height: '48px'
                  }
                }}
              />
            </Grid>
            <Grid item xs={12} sm={6} md={3}>
              <Autocomplete
                options={states}
                value={filters.state || null}
                onChange={(e, newValue) => handleFilterChange('state', newValue || '')}
                disablePortal
                openOnFocus
                ListboxProps={{
                  style: {
                    maxHeight: 240,
                    color: '#1A335E',
                    fontWeight: 600,
                  },
                }}
                slotProps={{
                  popper: {
                    placement: 'bottom-start',
                    disablePortal: true,
                    sx: { zIndex: 2000 }
                  },
                  paper: {
                    sx: {
                      mt: 0.5,
                      borderRadius: '4px',
                      border: '1px solid #EAEFF4',
                      boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
                      '& .MuiAutocomplete-option': {
                        color: '#1A335E',
                        fontWeight: 600,
                      }
                    }
                  }
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder="Select State/UT"
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        borderRadius: '4px',
                        backgroundColor: '#ffffff',
                        height: '48px'
                      }
                    }}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} sm={6} md={3}>
              <Autocomplete
                options={filterDivisions}
                value={filters.division || null}
                onChange={(e, newValue) => handleFilterChange('division', newValue || '')}
                disablePortal
                openOnFocus
                ListboxProps={{
                  style: {
                    maxHeight: 240,
                    color: '#1A335E',
                    fontWeight: 600,
                  },
                }}
                slotProps={{
                  popper: { placement: 'bottom-start', disablePortal: true, sx: { zIndex: 2000 } },
                  paper: {
                    sx: {
                      mt: 0.5,
                      borderRadius: '4px',
                      border: '1px solid #EAEFF4',
                      boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
                      '& .MuiAutocomplete-option': {
                        color: '#1A335E',
                        fontWeight: 600,
                      }
                    }
                  }
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder="Select Division"
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        borderRadius: '4px',
                        backgroundColor: '#ffffff',
                        height: '48px'
                      }
                    }}
                  />
                )}
              />
            </Grid>

            <Grid item xs={12} sm={6} md={3}>
              <Autocomplete
                options={filterStations}
                value={filters.station_name || null}
                onChange={(e, newValue) => handleFilterChange('station_name', newValue || '')}
                disablePortal
                openOnFocus
                ListboxProps={{
                  style: {
                    maxHeight: 240,
                    color: '#1A335E',
                    fontWeight: 600,
                  },
                }}
                slotProps={{
                  popper: {
                    placement: 'bottom-start',
                    disablePortal: true,
                    sx: { zIndex: 2000 }
                  },
                  paper: {
                    sx: {
                      mt: 0.5,
                      borderRadius: '4px',
                      border: '1px solid #EAEFF4',
                      boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
                      '& .MuiAutocomplete-option': {
                        color: '#1A335E',
                        fontWeight: 600,
                      }
                    }
                  }
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder="Select Station"
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        borderRadius: '4px',
                        backgroundColor: '#ffffff',
                        height: '48px'
                      }
                    }}
                  />
                )}
              />
            </Grid>
            <Grid item xs={12} sx={{ display: 'flex', justifyContent: 'flex-end' }}>
              <Button
                onClick={(e) => setSortMenuAnchor(e.currentTarget)}
                startIcon={<SwapVertIcon sx={{ fontSize: 18 }} />}
                sx={{
                  textTransform: 'none',
                  fontWeight: 700,
                  color: '#1A335E',
                  backgroundColor: '#ffffff',
                  border: '1px solid #E2E8F0',
                  borderRadius: '12px',
                  px: 2.5,
                  height: '40px',
                  '&:hover': { backgroundColor: '#F5F9FF', borderColor: '#0085db' }
                }}
              >
                Sort
              </Button>
              <Menu
                anchorEl={sortMenuAnchor}
                open={Boolean(sortMenuAnchor)}
                onClose={() => setSortMenuAnchor(null)}
                PaperProps={{ sx: { borderRadius: '16px', minWidth: '220px', mt: 1, boxShadow: '0 10px 30px rgba(15,23,42,0.15)' } }}
              >
                <Typography sx={{ px: 2, pt: 1.5, pb: 0.5, fontSize: '11px', fontWeight: 800, color: '#94A3B8', letterSpacing: '0.08em' }}>
                  SORT BY
                </Typography>
                {[
                  { key: 'state', label: 'State/UT' },
                  { key: 'division', label: 'Division' },
                  { key: 'station', label: 'Station Name' },
                  { key: 'stationCode', label: 'Station Code' },
                ].map((opt) => (
                  <MenuItem
                    key={opt.key}
                    onClick={() => { setViewSortBy(opt.key); setViewPage(1); }}
                    sx={{ fontWeight: 600, fontSize: '14px', color: '#1E293B', py: 1 }}
                  >
                    {viewSortBy === opt.key && <CheckIcon sx={{ fontSize: 16, color: '#0085db', mr: 1 }} />}
                    <span style={{ marginLeft: viewSortBy === opt.key ? 0 : 24 }}>{opt.label}</span>
                  </MenuItem>
                ))}
                <Divider sx={{ my: 0.5 }} />
                {[
                  { key: 'asc', label: 'Ascending' },
                  { key: 'desc', label: 'Descending' },
                ].map((opt) => (
                  <MenuItem
                    key={opt.key}
                    onClick={() => { setViewSortOrder(opt.key); setViewPage(1); }}
                    sx={{ fontWeight: 600, fontSize: '14px', color: '#1E293B', py: 1 }}
                  >
                    {viewSortOrder === opt.key && <CheckIcon sx={{ fontSize: 16, color: '#0085db', mr: 1 }} />}
                    <span style={{ marginLeft: viewSortOrder === opt.key ? 0 : 24 }}>{opt.label}</span>
                  </MenuItem>
                ))}
              </Menu>
            </Grid>
          </Grid>

          {loading && locations.length === 0 ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '400px' }}>
              <CircularProgress />
            </Box>
          ) : (
            <TableContainer component={Paper} className="mesh-surface" sx={{ backgroundColor: 'transparent', overflowX: 'auto' }}>
              <Table sx={{ minWidth: { xs: 'auto', md: 650 }, tableLayout: 'fixed' }}>
                <TableHead sx={{
                  '& .MuiTableCell-head': {
                    backgroundColor: '#0085db !important',
                    color: 'white !important',
                    fontWeight: 700,
                    borderBottom: 'none',
                    py: 1.5,
                    px: { xs: 1, md: 2 },
                    fontSize: { xs: '12px', md: '14px' },
                  }
                }}>
                  <TableRow sx={{ backgroundColor: '#0085db !important' }}>
                    <TableCell align="center" sx={{ width: { xs: '25%', md: '20%' } }}>State/UT</TableCell>
                    <TableCell align="center" sx={{ width: { xs: '30%', md: '30%' } }}>Division</TableCell>
                    <TableCell align="center" sx={{ width: { xs: '35%', md: '45%' } }}>St. Name</TableCell>
                    {/* Expand toggle header - moved to last column */}
                    <TableCell align="center" sx={{ width: '40px', px: 0.5 }} />
                  </TableRow>
                </TableHead>
                <TableBody>
                  {paginatedViewGroups.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} align="center" sx={{ py: 3 }}>
                        <Typography variant="body1" color="textSecondary">No locations found</Typography>
                      </TableCell>
                    </TableRow>
                  ) : (() => {
                    // Precompute total row count (across all divisions) for each state,
                    // and mark which group is the FIRST group for its state so the
                    // State cell only shows its label once (visually) even though every
                    // row still renders a real <TableCell> to keep columns aligned.
                    const stateRowSpans = {};
                    paginatedViewGroups.forEach(group => {
                      const stateName = group[0].state;
                      stateRowSpans[stateName] = (stateRowSpans[stateName] || 0) + group.length;
                    });
                    const seenStates = new Set();

                    return paginatedViewGroups.map((group, i) => {
                      const stateName = group[0].state;
                      const isFirstGroupForState = !seenStates.has(stateName);
                      if (isFirstGroupForState) seenStates.add(stateName);

                      return group.map((loc, index) => {
                        const rowKey = `${loc.id || i + '_' + index}`;
                        const isExpanded = !!expandedViewRows[rowKey];
                        return (
                          <React.Fragment key={rowKey}>
                            <TableRow
                              sx={{
                                '&:hover': { backgroundColor: '#F0F7FF' },
                                cursor: 'pointer',
                                backgroundColor: isExpanded ? '#EBF5FF' : 'inherit',
                                transition: 'background-color 0.2s',
                              }}
                              onClick={() => toggleViewRowExpansion(rowKey)}
                            >
                              {/* State - text shown only on first row of first group for this state; cell always present to keep column alignment stable even when rows above get expanded */}
                              <TableCell sx={{ px: { xs: 0.75, md: 2 }, py: 1.2, verticalAlign: 'middle' }}>
                                {isFirstGroupForState && index === 0 && (
                                  <Chip
                                    label={loc.state}
                                    size="small"
                                    sx={{
                                      backgroundColor: 'rgba(59, 130, 246, 0.1)',
                                      color: '#2563EB',
                                      fontWeight: 700,
                                      borderRadius: '8px',
                                      fontSize: { xs: '10px', md: '12px' },
                                      height: { xs: '22px', md: '24px' },
                                    }}
                                  />
                                )}
                              </TableCell>

                              {/* Division - text shown only on first row of this group; cell always present to keep column alignment stable */}
                              <TableCell sx={{ px: { xs: 0.75, md: 2 }, py: 1.2, fontSize: { xs: '12px', md: '14px' }, fontWeight: 500, color: '#374151', verticalAlign: 'middle' }}>
                                {index === 0 ? loc.division : ''}
                              </TableCell>

                              {/* Station Name - one row per station */}
                              <TableCell sx={{ px: { xs: 0.75, md: 2 }, py: 1.2, fontSize: { xs: '12px', md: '14px' }, fontWeight: 600, color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {loc.stationName}
                              </TableCell>

                              {/* Expand Icon - last column */}
                              <TableCell sx={{ px: 0.5, py: 1, width: '40px', textAlign: 'center' }}>
                                <IconButton
                                  size="small"
                                  sx={{
                                    p: 0.3,
                                    color: isExpanded ? '#0085db' : '#94A3B8',
                                    transition: 'transform 0.25s, color 0.2s',
                                    transform: isExpanded ? 'rotate(180deg)' : 'rotate(0deg)',
                                  }}
                                  onClick={(e) => { e.stopPropagation(); toggleViewRowExpansion(rowKey); }}
                                >
                                  <KeyboardArrowDownIcon fontSize="small" />
                                </IconButton>
                              </TableCell>
                            </TableRow>

                            {/* Expanded Detail Row */}
                            {isExpanded && (
                              <TableRow>
                                <TableCell colSpan={4} sx={{ p: 0, borderBottom: '2px solid #0085db22' }}>
                                  <Box
                                    sx={{
                                      backgroundColor: '#F0F9FF',
                                      px: { xs: 1.5, md: 3 },
                                      py: 1.5,
                                      display: 'flex',
                                      flexWrap: 'wrap',
                                      gap: 2,
                                      alignItems: 'center',
                                      borderLeft: '3px solid #0085db',
                                      animation: 'fadeIn 0.2s ease',
                                      '@keyframes fadeIn': {
                                        from: { opacity: 0, transform: 'translateY(-4px)' },
                                        to: { opacity: 1, transform: 'translateY(0)' },
                                      },
                                    }}
                                  >
                                    {/* Station Code */}
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                      <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '10px' }}>
                                        Code:
                                      </Typography>
                                      <Chip
                                        label={loc.stationCode || '—'}
                                        size="small"
                                        sx={{
                                          backgroundColor: '#DBEAFE',
                                          color: '#1D4ED8',
                                          fontWeight: 700,
                                          fontSize: '11px',
                                          borderRadius: '6px',
                                          height: '22px',
                                        }}
                                      />
                                    </Box>

                                    {/* Created By */}
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75 }}>
                                      <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: '10px' }}>
                                        Created By:
                                      </Typography>
                                      <Typography variant="caption" sx={{ fontWeight: 600, color: '#374151', fontSize: '12px' }}>
                                        {loc.creator ? `${loc.creator.firstName} ${loc.creator.lastName}` : '—'}
                                      </Typography>
                                    </Box>

                                    {/* Actions */}
                                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, ml: 'auto' }}>
                                      <Tooltip title="Edit location">
                                        <IconButton
                                          size="small"
                                          sx={{
                                            p: 0.75,
                                            backgroundColor: 'rgba(59,130,246,0.1)',
                                            borderRadius: '8px',
                                            '&:hover': { backgroundColor: 'rgba(59,130,246,0.2)' },
                                          }}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            const key = `${loc.state}__${loc.division}`;
                                            handleOpenEditDialog(grouped[key]);
                                          }}
                                        >
                                          <CustomEditIcon size={16} color="#2563EB" />
                                        </IconButton>
                                      </Tooltip>
                                      <Tooltip title="Delete location">
                                        <IconButton
                                          size="small"
                                          sx={{
                                            p: 0.75,
                                            backgroundColor: 'rgba(239,68,68,0.1)',
                                            borderRadius: '8px',
                                            '&:hover': { backgroundColor: 'rgba(239,68,68,0.2)' },
                                          }}
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleDeleteClick(loc);
                                          }}
                                        >
                                          <CustomDeleteIcon size={16} color="#DC2626" />
                                        </IconButton>
                                      </Tooltip>
                                    </Box>
                                  </Box>
                                </TableCell>
                              </TableRow>
                            )}
                          </React.Fragment>
                        );
                      });
                    });
                  })()}
                </TableBody>
              </Table>
            </TableContainer>
          )}

          {filteredLocations.length > 0 && (
            <Box
              sx={{
                mt: 3,
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: { xs: 'center', sm: 'space-between' },
                alignItems: 'center',
                gap: 1.5,
                p: { xs: 1.5, sm: 2 },
                backgroundColor: '#F8FAFC',
                borderRadius: '16px',
                border: '1px solid #EAEFF4',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexShrink: 0 }}>
                <Typography variant="body2" sx={{ color: '#64748B', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  Rows per page:
                </Typography>
                <Select
                  value={viewItemsPerPage}
                  onChange={(e) => {
                    setViewItemsPerPage(e.target.value);
                    setViewPage(1);
                  }}
                  size="small"
                  sx={{
                    height: '32px',
                    borderRadius: '8px',
                    backgroundColor: 'white',
                    fontSize: '13px',
                    fontWeight: 600,
                    minWidth: '70px',
                    '& .MuiSelect-select': {
                      color: '#1E293B',
                      WebkitTextFillColor: '#1E293B',
                    },
                    '& .MuiSvgIcon-root': { color: '#475569' },
                    '& .MuiOutlinedInput-notchedOutline': { borderColor: '#E2E8F0' },
                    '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#0085db' },
                  }}
                >
                  {[5, 10, 50, 100].map(option => (
                    <MenuItem key={option} value={option} sx={{ fontSize: '13px', fontWeight: 600 }}>
                      {option}
                    </MenuItem>
                  ))}
                </Select>
              </Box>

              <Pagination
                count={Math.ceil(sortedViewGroups.length / viewItemsPerPage)}
                page={viewPage}
                onChange={(e, v) => setViewPage(v)}
                color="primary"
                shape="rounded"
                siblingCount={0}
                sx={{
                  '& .MuiPaginationItem-root': {
                    borderRadius: '8px',
                    fontWeight: 600,
                    minWidth: { xs: '28px', sm: '32px' },
                    height: { xs: '28px', sm: '32px' },
                    fontSize: { xs: '12px', sm: '13px' },
                  },
                }}
              />
            </Box>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={showStateViewDialog}
        onClose={() => setShowStateViewDialog(false)}
        fullWidth
        maxWidth="lg"
      >
        <DialogTitle sx={{ m: 0, p: 3, pr: 8, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Box sx={{
            width: 48,
            height: 48,
            borderRadius: '50%',
            backgroundColor: '#0085db',
            color: 'white',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: '0 8px 16px rgba(0, 133, 219, 0.15)'
          }}>
            <CustomLocationIcon size={24} color="white" />
          </Box>
          <Box>
            <Typography variant="h5" sx={{ fontWeight: 800, color: '#111827', tracking: '-0.01em' }}>
              {selectedState?.state}
            </Typography>
            <Typography variant="body2" sx={{ color: '#6B7280', fontWeight: 500 }}>
              {selectedState?.locations?.length || 0} locations in this region
            </Typography>
          </Box>

          <Tooltip title="Refresh">
            <IconButton
              onClick={handleRefresh}
              disabled={loading}
              size="small"
              sx={{
                ml: 2,
                border: '1px solid #E5E7EB',
                borderRadius: '10px',
                display: { xs: 'none', sm: 'inline-flex' }  // ✅ hidden below 400px
              }}
            >
              <RefreshIcon fontSize="small" />
            </IconButton>
          </Tooltip>

          <IconButton
            aria-label="close"
            onClick={() => setShowStateViewDialog(false)}
            sx={{
              position: 'absolute',
              right: 24,
              top: 24,
              color: '#9CA3AF',
              border: '1px solid #E5E7EB',
              borderRadius: '12px',
              '&:hover': {
                backgroundColor: '#F9FAFB',
                color: '#111827',
                borderColor: '#D1D5DB'
              }
            }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <Grid container spacing={2} sx={{ mb: 3 }}>
            {/* Filter by Division */}
            <Grid item xs={12} sm={6} md={6}>
              <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700, color: '#2A3547', ml: 0.5 }}>
                Filter by Division
              </Typography>
              <Autocomplete
                options={dialogDivisions}
                value={dialogFilters.division || null}
                onChange={(e, newValue) => setDialogFilters(prev => ({ ...prev, division: newValue || '', station: '' }))}
                disablePortal
                openOnFocus
                ListboxProps={{
                  style: {
                    maxHeight: 240,
                    color: '#1A335E',
                    fontWeight: 600,
                  },
                }}
                slotProps={{
                  popper: {
                    placement: 'bottom-start',
                    disablePortal: true,
                    sx: { zIndex: 2000 }
                  },
                  paper: {
                    sx: {
                      mt: 0.5,
                      borderRadius: '4px',
                      border: '1px solid #EAEFF4',
                      boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
                      '& .MuiAutocomplete-option': {
                        color: '#1A335E',
                        fontWeight: 600,
                      }
                    }
                  }
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder="Select Division"
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        borderRadius: '4px',
                        backgroundColor: '#ffffff',
                        height: '48px'
                      }
                    }}
                  />
                )}
              />
            </Grid>

            {/* Filter by Station */}
            <Grid item xs={12} sm={6} md={6}>
              <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700, color: '#2A3547', ml: 0.5 }}>
                Filter by Station
              </Typography>
              <Autocomplete
                options={dialogStations}
                value={dialogFilters.station || null}
                onChange={(e, newValue) => setDialogFilters(prev => ({ ...prev, station: newValue || '' }))}
                disablePortal
                openOnFocus
                ListboxProps={{
                  style: {
                    maxHeight: 240,
                    color: '#1A335E',
                    fontWeight: 600,
                  },
                }}
                slotProps={{
                  popper: {
                    placement: 'bottom-start',
                    disablePortal: true,
                    sx: { zIndex: 2000 }
                  },
                  paper: {
                    sx: {
                      mt: 0.5,
                      borderRadius: '4px',
                      border: '1px solid #EAEFF4',
                      boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)',
                      '& .MuiAutocomplete-option': {
                        color: '#1A335E',
                        fontWeight: 600,
                      }
                    }
                  }
                }}
                renderInput={(params) => (
                  <TextField
                    {...params}
                    placeholder="Select Station"
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        borderRadius: '4px',
                        backgroundColor: '#ffffff',
                        height: '48px'
                      }
                    }}
                  />
                )}
              />
            </Grid>
          </Grid>
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow sx={{
                  backgroundColor: '#0085db !important',
                  '& .MuiTableCell-root': {
                    color: 'white !important',
                    fontWeight: 700,
                    backgroundColor: '#0085db !important',
                    borderBottom: 'none'
                  }
                }}>
                  <TableCell align={isDialogMobile ? 'left' : 'center'}>State</TableCell>
                  {!(isDialogMobile && isUltraCompactMobile) && (
                    <TableCell align={isDialogMobile ? 'left' : 'center'}>Division</TableCell>
                  )}
                  <TableCell align={isDialogMobile ? 'left' : 'center'}>Station Name</TableCell>
                  {!isDialogMobile && <TableCell align="center">Station Code</TableCell>}
                  {!isDialogMobile && <TableCell align="center">Created By</TableCell>}
                  {!isDialogMobile && <TableCell align="center">Actions</TableCell>}
                  {isDialogMobile && <TableCell align="center" sx={{ width: 60 }}>More</TableCell>}
                </TableRow>
              </TableHead>

              <TableBody>
                {dialogFilteredLocations.length > 0 ? (
                  isDialogMobile ? (
                    dialogMobileRows.map(({ loc, group, rowKey }) => {
                      const isExpanded = !!expandedDialogRows[rowKey];
                      return (
                        <React.Fragment key={rowKey}>
                          <TableRow>
                            <TableCell>{loc.state}</TableCell>
                            {!isUltraCompactMobile && <TableCell>{loc.division}</TableCell>}
                            <TableCell>
                              <Typography variant="body2" sx={{ fontWeight: 600, color: '#111827' }}>
                                {loc.stationName}
                              </Typography>
                              <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 600 }}>
                                {loc.stationCode}
                              </Typography>
                            </TableCell>
                            <TableCell align="center">
                              <IconButton
                                size="small"
                                onClick={() => toggleDialogRowExpansion(rowKey)}
                                aria-label={isExpanded ? 'collapse row' : 'expand row'}
                              >
                                {isExpanded ? <KeyboardArrowUpIcon /> : <KeyboardArrowDownIcon />}
                              </IconButton>
                            </TableCell>
                          </TableRow>
                          {isExpanded && (
                            <TableRow>
                              <TableCell colSpan={isUltraCompactMobile ? 3 : 4} sx={{ backgroundColor: '#F8FAFC' }}>
                                <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
                                  <Grid container spacing={1.5}>
                                    <Grid item xs={6}>
                                      <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700, display: 'block', mb: 0.3 }}>
                                        Division
                                      </Typography>
                                      <Typography variant="body2" sx={{ color: '#111827', fontWeight: 600 }}>
                                        {loc.division || '-'}
                                      </Typography>
                                    </Grid>
                                    <Grid item xs={6}>
                                      <Typography variant="caption" sx={{ color: '#64748B', fontWeight: 700, display: 'block', mb: 0.3 }}>
                                        Created By
                                      </Typography>
                                      <Typography variant="body2" sx={{ color: '#111827', fontWeight: 600 }}>
                                        {loc.creator
                                          ? `${loc.creator.firstName} ${loc.creator.lastName}`
                                          : '-'}
                                      </Typography>
                                    </Grid>
                                  </Grid>
                                  <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, borderTop: '1px solid #E2E8F0', pt: 1 }}>
                                    <IconButton onClick={() => handleOpenEditDialog(group)}>
                                      <CustomEditIcon size={20} color="#5D87FF" />
                                    </IconButton>
                                    <IconButton onClick={() => handleDeleteClick(loc)}>
                                      <CustomDeleteIcon size={20} color="#FA896B" />
                                    </IconButton>
                                  </Box>
                                </Box>
                              </TableCell>
                            </TableRow>
                          )}
                        </React.Fragment>
                      );
                    })
                  ) : (
                    dialogGroupedLocations.map((group, gIndex) =>
                      group.map((loc, index) => (
                        <TableRow key={`${gIndex}-${index}`}>
                          {index === 0 && (
                            <>
                              <TableCell rowSpan={group.length}>{loc.state}</TableCell>
                              <TableCell rowSpan={group.length}>{loc.division}</TableCell>
                            </>
                          )}

                          <TableCell>{loc.stationName}</TableCell>
                          <TableCell>{loc.stationCode}</TableCell>

                          {index === 0 && (
                            <TableCell rowSpan={group.length}>
                              {loc.creator
                                ? `${loc.creator.firstName} ${loc.creator.lastName}`
                                : '-'}
                            </TableCell>
                          )}

                          {index === 0 && (
                            <TableCell rowSpan={group.length} align="right">
                              <IconButton
                                onClick={() => handleOpenEditDialog(group)}
                              >
                                <CustomEditIcon size={20} color="#5D87FF" />
                              </IconButton>
                              <IconButton
                                onClick={() => handleDeleteClick(loc)}
                              >
                                <CustomDeleteIcon size={20} color="#FA896B" />
                              </IconButton>

                            </TableCell>
                          )}
                        </TableRow>
                      ))
                    )
                  )
                ) : (
                  <TableRow>
                    <TableCell colSpan={isDialogMobile ? (isUltraCompactMobile ? 3 : 4) : 6} align="center">
                      No locations found.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>

            </Table>
          </TableContainer>

          {/* <Box key={index} mb={2} p={1} borderBottom="1px solid #ddd">
                <Typography><b>Division:</b> {loc.division}</Typography>
                <Typography><b>Station:</b> {loc.stationName}</Typography>
                <Typography><b>Station Code:</b> {loc.stationCode}</Typography>
              </Box> */}


        </DialogContent>

      </Dialog>


      {/* Add/Edit Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={handleCloseDialog}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: {
            borderRadius: '24px',
            overflow: 'visible'
          }
        }}
      >
        <DialogTitle sx={{
          m: 0,
          p: 3,
          px: 4,
          pb: 1, // Reduced bottom padding
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          borderBottom: 'none' // Removed border as requested
        }}>
          <Box sx={{ position: 'relative', zIndex: 1 }}>
            <Typography variant="h5" sx={{ fontWeight: 800, color: '#2A3547', mb: 0.5, fontSize: { xs: '21px' } }}>
              {editingLocation ? 'Edit Location' : 'Add New Location'}
            </Typography>
            <Typography variant="body2" sx={{ color: '#5A6A85', fontWeight: 500, fontSize: { xs: '13px' } }}>
              {editingLocation ? 'Modify existing region records' : 'Register new distribution points in the system'}
            </Typography>
          </Box>

          <IconButton
            aria-label="close"
            onClick={handleCloseDialog}
            sx={{
              position: 'absolute',
              right: 24,
              top: '50%',
              transform: 'translateY(-50%)',
              color: '#5A6A85',
              backgroundColor: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: '12px',
              zIndex: 2,
              '&:hover': {
                backgroundColor: '#ECF2FF',
                color: '#5D87FF',
                borderColor: '#D1E1FF'
              }, fontSize: {
                xs: '13px'
              }, padding: { xs: "5px" }
            }}
          >
            <CloseIcon sx={{ fontSize: { xs: '16px', padding: { xs: "15px" } } }} />
          </IconButton>
        </DialogTitle>

        <DialogContent sx={{ p: 4 }}>
          {/* Mode switch - premium segmented control */}
          {!editingLocation && (
            <Box sx={{
              mt: 1,
              mb: 2,
              display: 'flex',
              width: '100%',
              p: '4px',
              bgcolor: '#F3F4F6',
              borderRadius: '6px',
            }}>
              <Tabs
                value={addMode}
                onChange={(e, v) => setAddMode(v)}
                variant="fullWidth"
                sx={{
                  width: '100%',
                  minHeight: '40px',
                  '& .MuiTabs-indicator': {
                    display: 'none'
                  }
                }}
              >
                <Tab
                  label="Single Mapping"
                  value="single"
                  sx={{
                    textTransform: 'none',
                    fontWeight: 700,
                    borderRadius: '4px',
                    minHeight: '40px',
                    px: 3,
                    fontSize: '14px',
                    color: '#6B7280',
                    transition: '0.2s',
                    '&.Mui-selected': {
                      color: 'white',
                      backgroundColor: '#2563EB',
                      boxShadow: '0 4px 10px rgba(37, 99, 235, 0.2)'
                    },
                    '&:hover:not(.Mui-selected)': {
                      color: '#1A335E'
                    }
                  }}
                />
                <Tab
                  label="Multi Mapping"
                  value="bulk"
                  sx={{
                    textTransform: 'none',
                    fontWeight: 700,
                    borderRadius: '4px',
                    minHeight: '40px',
                    px: 3,
                    fontSize: '14px',
                    color: '#6B7280',
                    transition: '0.2s',
                    '&.Mui-selected': {
                      color: 'white',
                      backgroundColor: '#2563EB',
                      boxShadow: '0 4px 10px rgba(37, 99, 235, 0.2)'
                    },
                    '&:hover:not(.Mui-selected)': {
                      color: '#1A335E'
                    }
                  }}
                />
              </Tabs>
            </Box>
          )}

          {/* Single Mode Form */}
          {(addMode === 'single' || editingLocation) && (
            <Grid container spacing={3} sx={{ mt: 0.5 }}>
              <Grid item xs={12} md={6}>
                <Box>
                  <Typography
                    variant="subtitle2"
                    sx={{
                      mb: 1.5,
                      fontWeight: 700,
                      color: '#1A335E',
                      fontSize: '0.85rem',
                      ml: 0.5
                    }}
                  >
                    State & UT
                  </Typography>
                  <Box sx={{ position: 'relative' }}>
                    <Autocomplete
                      fullWidth
                      options={states}
                      value={formData.state}
                      onChange={(e, newValue) => setFormData({ ...formData, state: newValue || '' })}
                      disablePortal
                      openOnFocus
                      ListboxProps={{
                        style: {
                          maxHeight: 240,
                          color: '#1A335E',
                          fontWeight: 600,
                        },
                      }}
                      slotProps={{
                        popper: {
                          placement: 'bottom-start',
                          disablePortal: true,
                          sx: {
                            zIndex: 2000
                          }
                        },
                        paper: {
                          sx: {
                            minWidth: '240px',
                            maxWidth: '420px',
                            borderRadius: '4px',
                            mt: 0.5,
                            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
                            border: '1px solid #EAEFF4',
                            '& .MuiAutocomplete-option': {
                              py: 1,
                              mx: 1,
                              my: 0.2,
                              borderRadius: '8px',
                              fontWeight: 500,
                              fontSize: '14px',
                              '&[aria-selected="true"]': {
                                backgroundColor: '#5D87FF !important',
                                color: 'white !important'
                              },
                              '&:hover': {
                                backgroundColor: '#ECF2FF !important',
                                color: '#5D87FF !important'
                              }
                            }
                          }
                        }
                      }}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          placeholder="Select State *"
                          error={!!formErrors.state}
                          helperText={formErrors.state}
                          InputProps={{
                            ...params.InputProps,
                            startAdornment: (
                              <InputAdornment position="start" sx={{ pl: 1 }}>
                                <MapPin size={18} color="#5D87FF" />
                              </InputAdornment>
                            ),
                          }}
                          sx={{
                            '& .MuiOutlinedInput-root': {
                              borderRadius: '12px',
                              backgroundColor: '#F8FAFC',
                              '& fieldset': {
                                borderWidth: '1px !important',
                                borderColor: '#E2E8F0 !important'
                              },
                              '&:hover fieldset': { borderColor: '#5D87FF !important' },
                              '&.Mui-focused fieldset': {
                                borderColor: '#5D87FF !important',
                                borderWidth: '1px !important'
                              },
                              height: '48px',
                              paddingTop: '0px',
                              paddingBottom: '0px',
                              '& .MuiAutocomplete-input': {
                                padding: '0 14px'
                              }
                            },
                            '& .MuiInputBase-input': {
                              color: '#1E293B',
                              WebkitTextFillColor: '#1E293B',
                            },
                            '& .MuiSvgIcon-root': { color: '#475569' },
                          }}
                        />
                      )}
                    />
                  </Box>
                </Box>
              </Grid>
              <Grid item xs={12} md={6}>
                <Box>
                  <Typography
                    variant="subtitle2"
                    sx={{
                      mb: 1.5,
                      fontWeight: 700,
                      color: '#1A335E',
                      fontSize: '0.85rem',
                      ml: 0.5
                    }}
                  >
                    Division
                  </Typography>
                  <Box sx={{ position: 'relative' }}>
                    <Autocomplete
                      fullWidth
                      freeSolo
                      options={existingDivisions}
                      value={formData.division}
                      onChange={(e, newValue) => setFormData({ ...formData, division: newValue || '' })}
                      onInputChange={(e, newValue) => setFormData({ ...formData, division: newValue || '' })}
                      disablePortal
                      openOnFocus
                      ListboxProps={{
                        style: {
                          maxHeight: 240,
                          color: '#1A335E',
                          fontWeight: 600,
                        },
                      }}
                      slotProps={{
                        popper: {
                          placement: 'bottom-start',
                          disablePortal: true,
                          sx: {
                            zIndex: 2000
                          }
                        },
                        paper: {
                          sx: {
                            minWidth: '240px',
                            maxWidth: '420px',
                            borderRadius: '4px',
                            mt: 0.5,
                            boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.1), 0 4px 6px -2px rgba(0, 0, 0, 0.05)',
                            border: '1px solid #EAEFF4',
                            '& .MuiAutocomplete-option': {
                              py: 1,
                              mx: 1,
                              my: 0.2,
                              borderRadius: '8px',
                              fontWeight: 500,
                              fontSize: '14px',
                              '&[aria-selected="true"]': {
                                backgroundColor: '#5D87FF !important',
                                color: 'white !important'
                              },
                              '&:hover': {
                                backgroundColor: '#ECF2FF !important',
                                color: '#5D87FF !important'
                              }
                            }
                          }
                        }
                      }}
                      renderInput={(params) => (
                        <TextField
                          {...params}
                          placeholder="Select or type division *"
                          error={!!formErrors.division}
                          helperText={formErrors.division}
                          InputProps={{
                            ...params.InputProps,
                            startAdornment: (
                              <InputAdornment position="start" sx={{ pl: 1 }}>
                                <Building2 size={18} color="#5D87FF" />
                              </InputAdornment>
                            ),
                          }}
                          sx={{
                            '& .MuiOutlinedInput-root': {
                              borderRadius: '12px',
                              backgroundColor: '#F8FAFC',
                              '& fieldset': {
                                borderWidth: '1px !important',
                                borderColor: '#E2E8F0 !important'
                              },
                              '&:hover fieldset': { borderColor: '#5D87FF !important' },
                              '&.Mui-focused fieldset': {
                                borderColor: '#5D87FF !important',
                                borderWidth: '1px !important'
                              },
                              height: '48px',
                              paddingTop: '0px',
                              paddingBottom: '0px',
                              '& .MuiAutocomplete-input': {
                                padding: '0 14px'
                              }
                            },
                            '& .MuiInputBase-input': {
                              color: '#1E293B',
                              WebkitTextFillColor: '#1E293B',
                            },
                            '& .MuiSvgIcon-root': { color: '#475569' },
                          }}
                        />
                      )}
                    />
                  </Box>
                </Box>
              </Grid>

              <Grid item xs={12}>
                <Divider sx={{ my: 1, borderColor: '#EAEFF4' }} />
                <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 2 }}>
                  <Typography
                    variant="subtitle2"
                    sx={{
                      fontWeight: 700,
                      color: '#1A335E',
                      fontSize: '1rem'
                    }}
                  >
                    Stations Details
                  </Typography>
                  <Button
                    onClick={() => addStation(null)}
                    startIcon={<AddIcon />}
                    size="small"
                    sx={{
                      textTransform: 'none',
                      fontWeight: 700,
                      color: '#2563EB',
                      '&:hover': { backgroundColor: '#F5F9FF' }
                    }}
                  >
                    Add Station
                  </Button>
                </Box>
              </Grid>

              {formData.stations.map((station, index) => (
                <Grid container spacing={2} key={index} sx={{ px: 2, mb: 2, alignItems: 'flex-end' }}>
                  <Grid item xs={12} sm={5}>
                    <Box sx={{ width: '100%' }}>
                      <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700, color: '#2A3547', ml: 0.5 }}>
                        Station Name
                      </Typography>
                      <TextField
                        fullWidth
                        placeholder="e.g., Central Warehouse"
                        value={station.stationName}
                        error={!!formErrors[`stationName_${index}`]}
                        helperText={formErrors[`stationName_${index}`]}
                        onChange={(e) => {
                          const value = e.target.value;
                          // Allow only letters and spaces
                          if (/^[a-zA-Z\s]*$/.test(value)) {
                            const stations = [...formData.stations];
                            stations[index].stationName = value;
                            setFormData({ ...formData, stations });
                          }
                        }}
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <Building2 size={16} color="#94A3B8" />
                            </InputAdornment>
                          ),
                        }}
                        sx={{
                          '& .MuiOutlinedInput-root': {
                            borderRadius: '12px',
                            backgroundColor: '#FFFFFF',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                            '& fieldset': {
                              borderWidth: '1px !important',
                              borderColor: '#E2E8F0 !important'
                            },
                            '&:hover fieldset': { borderColor: 'rgba(0, 0, 0, 0.6) !important' },
                            '&.Mui-focused fieldset': {
                              borderColor: '#5D87FF !important',
                              borderWidth: '1px !important'
                            },
                            height: '45px',
                            paddingTop: '0px',
                            paddingBottom: '0px',
                          }
                        }}
                      />
                    </Box>
                  </Grid>

                  <Grid item xs={12} sm={5}>
                    <Box sx={{ width: '100%' }}>
                      <Typography variant="subtitle2" sx={{ mb: 1, fontWeight: 700, color: '#2A3547', ml: 0.5 }}>
                        Station Code
                      </Typography>
                      <TextField
                        fullWidth
                        placeholder="e.g., WH-001"
                        value={station.stationCode}
                        error={!!formErrors[`stationCode_${index}`]}
                        helperText={formErrors[`stationCode_${index}`]}
                        onChange={(e) => {
                          const value = e.target.value;
                          // Allow only letters (auto-converted to uppercase)
                          if (/^[a-zA-Z]*$/.test(value)) {
                            const stations = [...formData.stations];
                            stations[index].stationCode = value.toUpperCase();
                            setFormData({ ...formData, stations });
                          }
                        }}
                        InputProps={{
                          startAdornment: (
                            <InputAdornment position="start">
                              <CheckCircle size={16} color="#94A3B8" />
                            </InputAdornment>
                          ),
                        }}
                        sx={{
                          '& .MuiOutlinedInput-root': {
                            borderRadius: '12px',
                            backgroundColor: '#FFFFFF',
                            boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
                            height: '45px',
                            '& fieldset': { borderColor: '#E2E8F0' },
                          }
                        }}
                      />
                    </Box>
                  </Grid>
                  <Grid item xs={12} sm={2} sx={{ display: 'flex' }}>
                    <Button
                      color="error"
                      variant="outlined"
                      onClick={() => removeStation(null, index)}
                      disabled={formData.stations.length === 1}
                      sx={{
                        height: '45px',
                        width: '100%',
                        textTransform: 'none',
                        fontWeight: 600,
                        borderRadius: '4px',
                        borderColor: '#FFEBE6',
                        backgroundColor: '#FFFBFA',
                        color: '#FA896B',
                        '&:hover': {
                          backgroundColor: '#FFF1F1',
                          borderColor: '#FA896B'
                        },
                        '&.Mui-disabled': {
                          borderColor: '#EAEFF4',
                          color: '#CBD5E0'
                        }
                      }}
                    >
                      Remove
                    </Button>
                  </Grid>
                </Grid>
              ))}
            </Grid>
          )}

          {/* Bulk/Multi-mapping Mode Form */}
          {addMode === 'bulk' && !editingLocation && (
            <Grid container spacing={2} sx={{ mt: 0 }}>

              {/* State Select */}
              <Grid item xs={12}>
                <Typography variant="subtitle2" sx={{ mb: 1.5, fontWeight: 700, color: '#1A335E', fontSize: '0.85rem', ml: 0.5 }}>
                  Select State
                </Typography>
                <Autocomplete
                  fullWidth
                  options={states}
                  value={bulkFormData.state || null}
                  onChange={(e, newValue) => setBulkFormData({ ...bulkFormData, state: newValue || '' })}
                  renderInput={(params) => (
                    <TextField
                      {...params}
                      placeholder="Choose a state *"
                      error={!!formErrors.state}
                      helperText={formErrors.state}
                      InputProps={{
                        ...params.InputProps,
                        startAdornment: (
                          <>
                            <InputAdornment position="start" sx={{ pl: 1 }}>
                              <MapPin size={18} color="#5D87FF" />
                            </InputAdornment>
                            {params.InputProps.startAdornment}
                          </>
                        ),
                      }}
                      sx={{
                        '& .MuiOutlinedInput-root': {
                          borderRadius: '12px',
                          backgroundColor: '#F8FAFC',
                          minHeight: '48px',
                          '& fieldset': { borderColor: formErrors.state ? '#FA896B' : '#E2E8F0' },
                          '&:hover fieldset': { borderColor: '#5D87FF' },
                        }
                      }}
                    />
                  )}
                />
              </Grid>

              {/* Divisions & their Stations */}
              {bulkFormData.divisions.map((division, dIdx) => (
                <Grid item xs={12} key={dIdx}>
                  <Paper
                    elevation={0}
                    sx={{
                      border: '1.5px solid #E2E8F0',
                      borderRadius: '12px',
                      p: 2.5,
                      backgroundColor: '#FAFBFF',
                    }}
                  >
                    {/* Division Header */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, mb: 2 }}>
                      <Building2 size={17} color="#5D87FF" />
                      <Typography variant="subtitle2" sx={{ fontWeight: 700, color: '#1A335E', fontSize: '0.85rem', flexGrow: 1 }}>
                        Division {dIdx + 1}
                      </Typography>
                      {bulkFormData.divisions.length > 1 && (
                        <IconButton
                          size="small"
                          onClick={() => removeDivision(dIdx)}
                          sx={{ color: '#FA896B', backgroundColor: '#FFF1F1', borderRadius: '8px', width: 30, height: 30 }}
                        >
                          <CloseIcon fontSize="small" />
                        </IconButton>
                      )}
                    </Box>

                    {/* Division Name */}
                    <TextField
                      fullWidth
                      placeholder="e.g., Hyderabad"
                      value={division.name}
                      onChange={(e) => updateDivisionName(dIdx, e.target.value)}
                      error={!!formErrors[`divisionName_${dIdx}`]}
                      helperText={formErrors[`divisionName_${dIdx}`]}
                      InputProps={{
                        startAdornment: (
                          <InputAdornment position="start">
                            <Building2 size={16} color="#94A3B8" />
                          </InputAdornment>
                        ),
                      }}
                      sx={{
                        mb: 2,
                        '& .MuiOutlinedInput-root': {
                          borderRadius: '10px',
                          backgroundColor: '#FFFFFF',
                          height: '45px',
                          '& fieldset': { borderColor: formErrors[`divisionName_${dIdx}`] ? '#FA896B' : '#D1E3FF' },
                          '&:hover fieldset': { borderColor: '#5D87FF' },
                        }
                      }}
                    />

                    {/* Stations under this Division */}
                    <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', mb: 1.5 }}>
                      <Typography variant="body2" sx={{ fontWeight: 700, color: '#2A3547', fontSize: '0.8rem' }}>
                        Stations
                      </Typography>
                      <Button
                        onClick={() => addStation(dIdx)}
                        startIcon={<AddIcon />}
                        size="small"
                        sx={{ textTransform: 'none', fontWeight: 700, color: '#2563EB', py: 0, '&:hover': { backgroundColor: '#F5F9FF' } }}
                      >
                        Add Station
                      </Button>
                    </Box>

                    <Stack spacing={1.5}>
                      {division.stations.map((station, sIdx) => (
                        <Box key={sIdx} sx={{ display: 'flex', flexDirection: { xs: 'column', sm: 'row' }, gap: 1.5, alignItems: 'flex-start' }}>
                          <TextField
                            placeholder="Station Name"
                            value={station.stationName}
                            onChange={(e) => {
                              const value = e.target.value;
                              // Allow only letters and spaces
                              if (/^[a-zA-Z\s]*$/.test(value)) {
                                updateBulkStation(dIdx, sIdx, 'stationName', value);
                              }
                            }}
                            error={!!formErrors[`stationName_${dIdx}_${sIdx}`]}
                            helperText={formErrors[`stationName_${dIdx}_${sIdx}`]}
                            InputProps={{
                              startAdornment: (
                                <InputAdornment position="start">
                                  <Building2 size={16} color="#94A3B8" />
                                </InputAdornment>
                              ),
                            }}
                            sx={{
                              flex: 1,
                              width: { xs: '100%', sm: 'auto' },
                              '& .MuiOutlinedInput-root': {
                                borderRadius: '10px',
                                backgroundColor: '#FFFFFF',
                                height: '44px',
                                '& fieldset': { borderColor: '#E2E8F0' },
                              }
                            }}
                          />
                          <Box
                            sx={{
                              display: 'flex',
                              flexDirection: 'row',   // ✅ always row
                              gap: 1.5,
                              width: { xs: '100%', sm: 'auto' },
                              flex: { xs: 'unset', sm: 1 },
                              alignItems: 'flex-start',
                            }}
                          >
                            <TextField
                              placeholder="Station Code"
                              value={station.stationCode}
                              onChange={(e) => {
                                const value = e.target.value;
                                if (/^[a-zA-Z]*$/.test(value)) {
                                  updateBulkStation(dIdx, sIdx, 'stationCode', value.toUpperCase());
                                }
                              }}
                              error={!!formErrors[`stationCode_${dIdx}_${sIdx}`]}
                              helperText={formErrors[`stationCode_${dIdx}_${sIdx}`]}
                              InputProps={{
                                startAdornment: (
                                  <InputAdornment position="start">
                                    <CheckCircle size={16} color="#94A3B8" />
                                  </InputAdornment>
                                ),
                              }}
                              sx={{
                                flex: 1,   // ✅ takes remaining width
                                '& .MuiOutlinedInput-root': {
                                  borderRadius: '10px',
                                  backgroundColor: '#FFFFFF',
                                  height: '44px',
                                  '& fieldset': { borderColor: '#E2E8F0' },
                                }
                              }}
                            />

                            <IconButton
                              size="small"
                              onClick={() => removeStation(dIdx, sIdx)}
                              disabled={division.stations.length === 1}
                              sx={{
                                mt: 0.5,
                                color: '#FA896B',
                                backgroundColor: '#FFFBFA',
                                borderRadius: '8px',
                                border: '1px solid #FFEBE6',
                                width: 40,
                                height: 40,
                                flexShrink: 0,   // ✅ prevent shrinking
                                '&:hover': { backgroundColor: '#FFF1F1' },
                                '&.Mui-disabled': { opacity: 0.35 }
                              }}
                            >
                              <DeleteIcon fontSize="small" />
                            </IconButton>
                          </Box>
                        </Box>
                      ))}
                    </Stack>
                  </Paper>
                </Grid>
              ))}

              {/* Add Division Button */}
              <Grid item xs={12}>
                <Button
                  onClick={addDivision}
                  startIcon={<AddIcon />}
                  variant="outlined"
                  fullWidth
                  sx={{
                    textTransform: 'none',
                    fontWeight: 700,
                    color: '#2563EB',
                    borderColor: '#D1E3FF',
                    borderRadius: '10px',
                    py: 1,
                    '&:hover': { backgroundColor: '#F5F9FF', borderColor: '#2563EB' }
                  }}
                >
                  Add Another Division
                </Button>
              </Grid>

            </Grid>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 4, pb: 4, pt: 3, justifyContent: 'space-between', backgroundColor: '#F8FAFC', borderTop: '1px solid #EAEFF4' }}>
          <Button
            onClick={handleCloseDialog}
            variant="outlined"
            sx={{
              borderRadius: '4px',
              textTransform: 'none',
              fontWeight: 700,
              color: '#1A335E',
              borderColor: '#D1E3FF',
              px: 4,
              py: 1,
              '&:hover': {
                backgroundColor: '#F5F9FF',
                borderColor: '#2563EB',
                color: '#2563EB'
              }
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            variant="contained"
            disabled={loading}
            sx={{
              borderRadius: '4px',
              px: 5,
              py: 1,
              backgroundColor: '#2563EB',
              '&:hover': { backgroundColor: '#1E40AF' },
              textTransform: 'none',
              fontWeight: 800,
              fontSize: '15px',
              boxShadow: '0 4px 12px rgba(37, 99, 235, 0.2)',
              display: 'flex',
              gap: 1
            }}
          >
            {loading ? (
              <CircularProgress size={20} color="inherit" />
            ) : (
              editingLocation ? 'Update Records' : 'Register Location'
            )}
          </Button>
        </DialogActions>
      </Dialog>
      {/* Delete Confirmation Dialog */}
      <Dialog open={deleteConfirmOpen} onClose={() => { setDeleteConfirmOpen(false); setLocationToDelete(null); }} PaperProps={{ sx: { borderRadius: '4px' } }}>
        <DialogTitle sx={{ m: 0, p: 3, pr: 8, fontWeight: 800, color: '#111827' }}>
          Confirm Delete
          <IconButton
            aria-label="close"
            onClick={() => { setDeleteConfirmOpen(false); setLocationToDelete(null); }}
            sx={{
              position: 'absolute',
              right: 20,
              top: 20,
              color: '#9CA3AF',
              border: '1px solid #E5E7EB',
              borderRadius: '12px',
              '&:hover': {
                backgroundColor: '#F9FAFB',
                color: '#111827',
                borderColor: '#D1D5DB'
              }
            }}
          >
            <CloseIcon />
          </IconButton>
        </DialogTitle>

        <DialogContent>
          <Typography>
            Are you sure you want to delete the location{' '}
            <strong>{locationToDelete?.stationName}</strong> ({locationToDelete?.stationCode}) in{' '}
            <strong>{locationToDelete?.division}, {locationToDelete?.state}</strong>?
          </Typography>
        </DialogContent>

        <DialogActions sx={{ px: 3, pb: 3 }}>
          <Button onClick={() => { setDeleteConfirmOpen(false); setLocationToDelete(null); }} sx={{ borderRadius: '4px', textTransform: 'none', fontWeight: 600, color: '#1A335E' }}>
            Cancel
          </Button>
          <Button
            color="error"
            variant="contained"
            onClick={handleConfirmDelete}
            disabled={loading}
            sx={{
              borderRadius: '4px',
              textTransform: 'none',
              fontWeight: 700,
              backgroundColor: '#DC2626',
              '&:hover': { backgroundColor: '#B91C1C' }
            }}
          >
            Delete Permanently
          </Button>
        </DialogActions>
      </Dialog>
      <Snackbar open={snackbar.open} autoHideDuration={6000} onClose={handleCloseSnackbar} anchorOrigin={{ vertical: 'top', horizontal: 'right' }}>
        <Alert onClose={handleCloseSnackbar} severity={snackbar.severity} variant="filled" sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
};

export default React.memo(LocationManagement);
