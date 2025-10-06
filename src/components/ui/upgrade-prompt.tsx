/**
 * 升级提示组件
 * 当用户尝试使用Pro功能时显示升级提示
 */

import React, { useState, useEffect } from 'react'
import {
  IconX as X,
  IconCrown as Crown,
  IconExternalLink as ExternalLink,
  IconInfoCircle as Info,
  IconCheck as Check,
} from '@tabler/icons-react'
import { MEMBERSHIP_API_CONFIG } from '../../config/membership-api'

interface UpgradePromptProps {
  isOpen: boolean
  onClose: () => void
  title?: string
  message: string
  featureType?: string
  upgradeUrl?: string
}

export const UpgradePrompt: React.FC<UpgradePromptProps> = ({
  isOpen,
  onClose,
  title = 'Upgrade to Pro',
  message,
  featureType,
  upgradeUrl = MEMBERSHIP_API_CONFIG.registerUrl,
}) => {
  const [isVisible, setIsVisible] = useState(false)
  const [isClosing, setIsClosing] = useState(false)

  useEffect(() => {
    if (isOpen) {
      setIsVisible(true)
      setIsClosing(false)
    } else {
      setIsClosing(true)
      setTimeout(() => {
        setIsVisible(false)
      }, 300)
    }
  }, [isOpen])

  const handleClose = () => {
    setIsClosing(true)
    setTimeout(() => {
      onClose()
    }, 300)
  }

  const handleUpgrade = () => {
    window.open(upgradeUrl, '_blank')
    handleClose()
  }

  const getFeatureIcon = () => {
    switch (featureType) {
      case 'export_scope':
        return '🎯'
      case 'metadata_export':
        return '📊'
      case 'custom_template':
        return '🎨'
      case 'export':
        return '📤'
      default:
        return '⭐'
    }
  }

  const getFeatureDescription = () => {
    switch (featureType) {
      case 'export_scope':
        return 'Export selected messages or filter by role'
      case 'metadata_export':
        return 'Include platform, URL, timestamp, and more'
      case 'custom_template':
        return 'Create custom export formats and templates'
      case 'export':
        return 'Unlimited daily exports'
      default:
        return 'Unlock all premium features'
    }
  }

  if (!isVisible) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* 背景遮罩 */}
      <div
        className={`absolute inset-0 bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${
          isClosing ? 'opacity-0' : 'opacity-100'
        }`}
        onClick={handleClose}
      />

      {/* 提示框 */}
      <div
        className={`relative mx-4 max-w-md w-full bg-white dark:bg-gray-800 rounded-2xl shadow-2xl transition-all duration-300 transform ${
          isClosing ? 'scale-95 opacity-0 translate-y-4' : 'scale-100 opacity-100 translate-y-0'
        }`}
      >
        {/* 关闭按钮 */}
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 p-2 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 transition-colors"
          aria-label="Close"
        >
          <X size={20} />
        </button>

        <div className="p-8">
          {/* 头部 */}
          <div className="flex items-center justify-center mb-6">
            <div className="w-16 h-16 bg-gradient-to-br from-yellow-400 to-amber-600 rounded-full flex items-center justify-center text-white shadow-lg">
              <Crown size={28} />
            </div>
          </div>

          <div className="text-center mb-6">
            <h3 className="text-2xl font-bold text-gray-900 dark:text-white mb-2">{title}</h3>
            <p className="text-gray-600 dark:text-gray-300">{message}</p>
          </div>

          {/* 功能展示 */}
          {featureType && (
            <div className="bg-gradient-to-r from-amber-50 to-yellow-50 dark:from-amber-900/20 dark:to-yellow-900/20 rounded-xl p-4 mb-6 border border-amber-200 dark:border-amber-800">
              <div className="flex items-center mb-2">
                <span className="text-2xl mr-3">{getFeatureIcon()}</span>
                <div>
                  <h4 className="font-semibold text-gray-900 dark:text-white">
                    {featureType.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())}
                  </h4>
                  <p className="text-sm text-gray-600 dark:text-gray-300">
                    {getFeatureDescription()}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Pro功能亮点 */}
          <div className="space-y-3 mb-6">
            <div className="flex items-start">
              <Check className="w-5 h-5 text-green-500 mr-3 mt-0.5 flex-shrink-0" />
              <span className="text-gray-700 dark:text-gray-300">Unlimited daily exports</span>
            </div>
            <div className="flex items-start">
              <Check className="w-5 h-5 text-green-500 mr-3 mt-0.5 flex-shrink-0" />
              <span className="text-gray-700 dark:text-gray-300">Export selected messages</span>
            </div>
            <div className="flex items-start">
              <Check className="w-5 h-5 text-green-500 mr-3 mt-0.5 flex-shrink-0" />
              <span className="text-gray-700 dark:text-gray-300">Rich metadata export</span>
            </div>
            <div className="flex items-start">
              <Check className="w-5 h-5 text-green-500 mr-3 mt-0.5 flex-shrink-0" />
              <span className="text-gray-700 dark:text-gray-300">Custom templates</span>
            </div>
          </div>

          {/* 价格提示 */}
          <div className="bg-gray-50 dark:bg-gray-700 rounded-lg p-4 mb-6">
            <div className="text-center">
              <div className="text-2xl font-bold text-gray-900 dark:text-white mb-1">
                from $1.25
                <span className="text-lg font-normal text-gray-600 dark:text-gray-400">/month</span>
              </div>
              <div className="text-sm text-gray-600 dark:text-gray-400">
                Save 37.5% with yearly plan
              </div>
            </div>
          </div>

          {/* 行动按钮 */}
          <div className="space-y-3">
            <button
              onClick={handleUpgrade}
              className="w-full py-3 px-6 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-600 hover:to-amber-700 text-white font-semibold rounded-xl transition-all duration-200 transform hover:scale-105 shadow-lg hover:shadow-xl flex items-center justify-center"
            >
              <Crown size={18} className="mr-2" />
              Upgrade Now
              <ExternalLink size={16} className="ml-2" />
            </button>

            <button
              onClick={handleClose}
              className="w-full py-3 px-6 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-300 font-medium rounded-xl transition-colors"
            >
              Maybe Later
            </button>
          </div>

          {/* 帮助链接 */}
          <div className="mt-6 pt-4 border-t border-gray-200 dark:border-gray-600">
            <div className="flex items-center justify-center text-sm text-gray-500 dark:text-gray-400">
              <Info size={14} className="mr-1" />
              Questions? Contact support
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Hook for managing upgrade prompt state
 */
export const useUpgradePrompt = () => {
  const [prompt, setPrompt] = useState<{
    isOpen: boolean
    title?: string
    message: string
    featureType?: string
    upgradeUrl?: string
  }>({
    isOpen: false,
    message: '',
  })

  const showUpgradePrompt = (
    message: string,
    options?: {
      title?: string
      featureType?: string
      upgradeUrl?: string
    }
  ) => {
    setPrompt({
      isOpen: true,
      message,
      ...options,
    })
  }

  const hideUpgradePrompt = () => {
    setPrompt(prev => ({ ...prev, isOpen: false }))
  }

  return {
    prompt,
    showUpgradePrompt,
    hideUpgradePrompt,
  }
}

/**
 * Global upgrade prompt component that listens for messages
 */
export const GlobalUpgradePrompt: React.FC = () => {
  const { prompt, showUpgradePrompt, hideUpgradePrompt } = useUpgradePrompt()

  useEffect(() => {
    const handleMessage = (message: {
      type: string
      payload?: { title?: string; message?: string; upgradeUrl?: string; featureType?: string }
    }) => {
      if (message.type === 'SHOW_UPGRADE_PROMPT' && message.payload) {
        const { title, message: msg, upgradeUrl, featureType } = message.payload

        // Extract feature type from message if not provided
        let detectedFeatureType = featureType
        if (!detectedFeatureType && msg) {
          if (msg.includes('selected messages') || msg.includes('role')) {
            detectedFeatureType = 'export_scope'
          } else if (msg.includes('metadata') || msg.includes('platform')) {
            detectedFeatureType = 'metadata_export'
          } else if (msg.includes('template')) {
            detectedFeatureType = 'custom_template'
          } else if (msg.includes('daily limit') || msg.includes('export limit')) {
            detectedFeatureType = 'export'
          }
        }

        showUpgradePrompt(msg || 'Upgrade to Pro', {
          title,
          featureType: detectedFeatureType,
          upgradeUrl,
        })
      }
    }

    // Listen for messages from background script
    chrome.runtime.onMessage.addListener(handleMessage)

    return () => {
      chrome.runtime.onMessage.removeListener(handleMessage)
    }
  }, [showUpgradePrompt])

  return (
    <UpgradePrompt
      isOpen={prompt.isOpen}
      onClose={hideUpgradePrompt}
      title={prompt.title}
      message={prompt.message}
      featureType={prompt.featureType}
      upgradeUrl={prompt.upgradeUrl}
    />
  )
}
