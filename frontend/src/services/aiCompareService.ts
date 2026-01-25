import { apiClient } from './apiClient'

export type AiDiffResult = {
  job_id: number
  diff_text: string
}

export class AiCompareService {
  async compareVersions(input: { fromVersionId: number; toVersionId: number }): Promise<AiDiffResult> {
    const resp = await apiClient.post<AiDiffResult>('/ai/diff', {
      from_version_id: input.fromVersionId,
      to_version_id: input.toVersionId,
    })
    if (!resp.success || !resp.data) {
      throw new Error(resp.message || 'Failed to compare versions')
    }
    return resp.data
  }
}

export const aiCompareService = new AiCompareService()

