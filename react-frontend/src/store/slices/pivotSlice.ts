import { createSlice } from '@reduxjs/toolkit';
import type { PivotState } from '../types';

const initialState: PivotState = {
  config: {
    collection: '',
    rows: [],
    cols: [],
    vals: [],
    filters: [],
    limit: 1000,
    skip: 0,
    subtotal: false,
  },
  data: null,
  fields: [],
  availableFields: [],
  dragState: {
    isDragging: false,
    draggedField: null,
    dragSource: null,
    dragTarget: null,
    dragIndex: null,
  },
  selectedField: null,
  expandedRows: [],
  loading: false,
  error: null,
  isUploadedMode: false,
  viewMode: 'pivot',
};

const pivotSlice = createSlice({
  name: 'pivot',
  initialState,
  reducers: {
    // TODO: Implement pivot slice reducers
  },
});

export const { } = pivotSlice.actions;
export default pivotSlice.reducer;