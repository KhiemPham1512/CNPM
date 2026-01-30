import { ReactNode, useState } from 'react'

interface Tab {
  id: string
  label: string
  content: ReactNode
}

interface TabsProps {
  tabs: Tab[]
  defaultTab?: string
}

export function Tabs({ tabs, defaultTab }: TabsProps) {
  const [activeTab, setActiveTab] = useState(defaultTab || tabs[0]?.id)

  const activeTabContent = tabs.find(tab => tab.id === activeTab)?.content

  return (
    <div className="space-y-6">
      <div className="border-b border-secondary-200">
        <nav className="flex space-x-6">
          {tabs.map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`
                pb-4 px-1 text-[13px] font-bold uppercase tracking-widest transition-all relative
                ${activeTab === tab.id
                  ? 'text-primary-800'
                  : 'text-secondary-400 hover:text-secondary-600'
                }
              `}
            >
              {tab.label}
              {activeTab === tab.id && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary-800 rounded-full" />
              )}
            </button>
          ))}
        </nav>
      </div>
      <div className="animate-in fade-in duration-300">{activeTabContent}</div>
    </div>
  )
}
