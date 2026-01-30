import { ReactNode } from 'react'

interface Column<T> {
  key: string
  header: string
  render?: (item: T) => ReactNode
  accessor?: (item: T) => string | number
}

interface TableProps<T> {
  columns: Column<T>[]
  data: T[]
  emptyMessage?: string
}

export function Table<T extends Record<string, any>>({
  columns,
  data,
  emptyMessage = 'No records found in the repository',
}: TableProps<T>) {
  return (
    <div className="overflow-x-auto border border-secondary-200 rounded-lg">
      <table className="min-w-full divide-y divide-secondary-200">
        <thead className="bg-secondary-50">
          <tr>
            {columns.map(column => (
              <th
                key={column.key}
                className="px-6 py-4 text-left text-[11px] font-bold text-secondary-500 uppercase tracking-widest"
              >
                {column.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-secondary-100">
          {data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length}
                className="px-6 py-12 text-center text-sm text-secondary-400 italic"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((item, index) => (
              <tr key={index} className="hover:bg-secondary-50 transition-colors group">
                {columns.map(column => (
                  <td key={column.key} className="px-6 py-4 whitespace-nowrap text-sm text-secondary-700">
                    {column.render
                      ? column.render(item)
                      : column.accessor
                        ? column.accessor(item)
                        : item[column.key]}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  )
}
