import { useState } from 'react'
import { Toaster } from 'react-hot-toast'
import MainLayout from './components/layout/MainLayout'
import ConfigPanel from './components/config/ConfigPanel'
import FilterPanel from './components/filter/FilterPanel'
import PivotTable from './components/table/PivotTable'
import { usePivotData } from './hooks/usePivotData'
import { useCollections } from './hooks/useCollections'
import './App.css'

function App() {
  const [selectedCollection, setSelectedCollection] = useState<string>('')
  const [viewMode, setViewMode] = useState<'pivot' | 'raw'>('pivot')
  const [subtotalEnabled, setSubtotalEnabled] = useState(false)
  
  const { collections, loading: collectionsLoading } = useCollections()
  const { 
    pivotData, 
    loading: pivotLoading, 
    error: pivotError,
    executeQuery,
    peekData,
    exportData 
  } = usePivotData()

  return (
    <MainLayout>
      <div className="container">
        <FilterPanel 
          pivotData={pivotData}
          onApplyFilters={() => {}}
          onClearFilters={() => {}}
        />
        
        <ConfigPanel
          collections={collections}
          selectedCollection={selectedCollection}
          onCollectionChange={setSelectedCollection}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          subtotalEnabled={subtotalEnabled}
          onSubtotalToggle={setSubtotalEnabled}
          onExecuteQuery={executeQuery}
          onPeekData={peekData}
          onExportData={exportData}
          loading={collectionsLoading || pivotLoading}
        />
        
        <PivotTable
          data={pivotData}
          loading={pivotLoading}
          error={pivotError}
          viewMode={viewMode}
          subtotalEnabled={subtotalEnabled}
        />
      </div>
      
      <Toaster position="top-right" />
    </MainLayout>
  )
}

export default App