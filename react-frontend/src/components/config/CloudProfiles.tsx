import React, { useState, useEffect } from 'react'
import { Save, Download, List, Trash2 } from 'lucide-react'
import { apiService } from '@/services/api'
import toast from 'react-hot-toast'
import type { UserProfile } from '@/types'

interface CloudProfilesProps {
  // Props if needed
}

const CloudProfiles: React.FC<CloudProfilesProps> = () => {
  const [profiles, setProfiles] = useState<UserProfile[]>([])
  const [profileName, setProfileName] = useState('')
  const [loading, setLoading] = useState(false)
  const [userId] = useState('default-user') // In real app, this would come from auth

  // Load profiles on mount
  useEffect(() => {
    loadProfiles()
  }, [userId])

  const loadProfiles = async () => {
    try {
      const data = await apiService.getUserProfiles(userId)
      setProfiles(data)
    } catch (error) {
      console.error('Failed to load profiles:', error)
      // Don't show error toast on initial load
    }
  }

  const saveProfile = async () => {
    if (!profileName.trim()) {
      toast.error('请输入配置名称')
      return
    }

    setLoading(true)
    try {
      // In a real app, you would get the current configuration from your app state
      const currentConfig = {
        name: profileName,
        config: {
          layout: {
            rows: [],
            cols: [],
            vals: []
          },
          viewMode: 'pivot' as const,
          subtotalEnabled: false,
          filters: {}
        }
      }

      await apiService.saveUserProfile(userId, currentConfig)
      await loadProfiles()
      setProfileName('')
      toast.success('配置保存成功')
    } catch (error) {
      toast.error('保存配置失败')
    } finally {
      setLoading(false)
    }
  }

  const deleteProfile = async (profileId: string) => {
    if (!confirm('确定要删除这个配置吗？')) {
      return
    }

    try {
      await apiService.deleteUserProfile(userId, profileId)
      await loadProfiles()
      toast.success('配置删除成功')
    } catch (error) {
      toast.error('删除配置失败')
    }
  }

  const loadProfile = (profile: UserProfile) => {
    // In a real app, you would apply the loaded configuration
    toast.success(`已加载配置: ${profile.name}`)
  }

  return (
    <div className="space-y-3">
      <h2>云端配置</h2>
      
      <div className="space-y-2">
        <label>配置名称</label>
        <div className="flex gap-2">
          <input
            type="text"
            placeholder="如：销售看板"
            value={profileName}
            onChange={(e) => setProfileName(e.target.value)}
            className="flex-1"
          />
          <button
            onClick={saveProfile}
            disabled={loading || !profileName.trim()}
            className="secondary flex items-center gap-1"
          >
            <Save size={14} />
            保存
          </button>
        </div>
      </div>

      {profiles.length > 0 && (
        <div className="space-y-2">
          <h3 className="flex items-center gap-2">
            <List size={16} />
            已保存的配置
          </h3>
          <div className="max-h-32 overflow-y-auto space-y-1">
            {profiles.map((profile) => (
              <div
                key={profile.id}
                className="flex items-center justify-between p-2 bg-gray-50 rounded text-sm"
              >
                <span className="font-medium">{profile.name}</span>
                <div className="flex gap-1">
                  <button
                    onClick={() => loadProfile(profile)}
                    className="p-1 hover:bg-blue-100 rounded"
                    title="加载配置"
                  >
                    <Download size={12} />
                  </button>
                  <button
                    onClick={() => deleteProfile(profile.id)}
                    className="p-1 hover:bg-red-100 rounded text-red-600"
                    title="删除配置"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default CloudProfiles