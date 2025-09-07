import React, { useState, useRef } from 'react'
import { Upload, FileSpreadsheet } from 'lucide-react'
import toast from 'react-hot-toast'

interface FileUploadProps {
  onUpload: (file: File, options: { sheet?: string; startRow?: number }) => void
}

const FileUpload: React.FC<FileUploadProps> = ({ onUpload }) => {
  const [file, setFile] = useState<File | null>(null)
  const [sheetName, setSheetName] = useState('')
  const [startRow, setStartRow] = useState(1)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0]
    if (selectedFile) {
      setFile(selectedFile)
      toast.success(`已选择文件: ${selectedFile.name}`)
    }
  }

  const handleUpload = () => {
    if (!file) {
      toast.error('请先选择文件')
      return
    }

    const options = {
      sheet: sheetName || undefined,
      startRow: startRow > 1 ? startRow : undefined,
    }

    onUpload(file, options)
    setFile(null)
    setSheetName('')
    setStartRow(1)
    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const isExcelFile = file && (
    file.name.endsWith('.xlsx') || 
    file.name.endsWith('.xls') || 
    file.name.endsWith('.xlsm')
  )

  return (
    <div className="space-y-3">
      <h2>本地文件导入（Excel/CSV）</h2>
      
      <div className="grid2">
        <div>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.tsv,.txt,.xlsx,.xls,.xlsm"
              onChange={handleFileSelect}
              className="hidden"
            />
            <div className="flex items-center gap-2 px-3 py-2 border border-dashed border-gray-300 rounded-lg hover:border-blue-400 transition-colors">
              <FileSpreadsheet size={20} className="text-muted" />
              <span className="text-sm">
                {file ? file.name : '选择文件...'}
              </span>
            </div>
          </label>
        </div>
        
        {isExcelFile && (
          <div>
            <label>工作表名或索引（可选）</label>
            <input
              type="text"
              placeholder="Sheet1 或 0"
              value={sheetName}
              onChange={(e) => setSheetName(e.target.value)}
            />
          </div>
        )}
      </div>

      <div className="grid2">
        <div>
          <label>从第几行开始读取（1基）</label>
          <input
            type="number"
            min="1"
            value={startRow}
            onChange={(e) => setStartRow(parseInt(e.target.value) || 1)}
          />
        </div>
        
        <div className="flex items-end">
          <button
            onClick={handleUpload}
            disabled={!file}
            className="secondary flex items-center gap-1"
          >
            <Upload size={16} />
            读取并加载
          </button>
        </div>
      </div>

      {file && (
        <div className="text-sm text-muted bg-gray-50 p-2 rounded">
          <div>文件名: {file.name}</div>
          <div>大小: {(file.size / 1024).toFixed(1)} KB</div>
          <div>类型: {file.type || '未知'}</div>
        </div>
      )}
    </div>
  )
}

export default FileUpload