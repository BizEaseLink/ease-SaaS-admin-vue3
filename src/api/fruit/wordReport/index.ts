import request from '@/config/axios'

/** Word 检验报告 API（BE-8.4） */
export const WordReportApi = {
  getTemplateFields: async () => {
    return await request.get<string[]>({ url: '/fruit/word-report/template-fields' })
  },
  generateReport: async (data: Record<string, any>) => {
    return await request.download({ url: '/fruit/word-report/generate', data, method: 'POST' })
  }
}
