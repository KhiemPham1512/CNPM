interface WorkflowStep {
  code: string
  label: string
  order: number
}

interface WorkflowProgressBarProps {
  steps: WorkflowStep[]
  currentStatus: string
}

export function WorkflowProgressBar({ steps, currentStatus }: WorkflowProgressBarProps) {
  const currentStepIndex = steps.findIndex(step => step.code === currentStatus)
  const sortedSteps = [...steps].sort((a, b) => a.order - b.order)

  return (
    <div className="w-full py-8">
      <div className="relative">
        <div className="absolute top-4 left-0 right-0 h-0.5 bg-secondary-200">
          <div
            className="h-full bg-primary-800 transition-all duration-500"
            style={{
              width: currentStepIndex >= 0
                ? `${(currentStepIndex / (sortedSteps.length - 1)) * 100}%`
                : '0%'
            }}
          />
        </div>

        <div className="relative flex justify-between">
          {sortedSteps.map((step, index) => {
            const isCompleted = currentStepIndex >= 0 && index < currentStepIndex
            const isCurrent = index === currentStepIndex

            return (
              <div key={step.code} className="flex flex-col items-center flex-1">
                <div
                  className={`
                    relative z-10 flex items-center justify-center w-8 h-8 rounded border-2 transition-all duration-300
                    ${isCompleted
                      ? 'bg-primary-800 border-primary-800 text-white'
                      : isCurrent
                        ? 'bg-white border-primary-800 text-primary-800 ring-4 ring-primary-100'
                        : 'bg-white border-secondary-300 text-secondary-400'
                    }
                  `}
                >
                  {isCompleted ? (
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  ) : (
                    <span className="text-xs font-bold">{index + 1}</span>
                  )}
                </div>

                <div className="mt-4 text-center">
                  <p
                    className={`
                      text-[10px] font-bold uppercase tracking-widest
                      ${isCompleted || isCurrent
                        ? 'text-primary-950'
                        : 'text-secondary-400'
                      }
                    `}
                  >
                    {step.label}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
