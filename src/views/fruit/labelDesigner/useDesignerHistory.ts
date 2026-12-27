import { computed, ref } from 'vue'
import type { LabelTemplateJson } from '@/api/fruit/labelTemplate'

/** 可撤销/重做的完整设计态快照 */
export interface DesignerSnapshot {
  bizType: string
  templateJson: LabelTemplateJson
  form: {
    templateName: string
    templateCode: string
    changeLog: string
    remark: string
  }
}

function snapshotKey(s: DesignerSnapshot): string {
  return JSON.stringify(s)
}

function cloneSnapshot(s: DesignerSnapshot): DesignerSnapshot {
  return JSON.parse(JSON.stringify(s)) as DesignerSnapshot
}

/**
 * 设计器历史栈：一次离散编辑或一次拖拽记一步；支持上一步（撤销）、下一步（重做）与未保存检测。
 */
export function useDesignerHistory(limit = 60) {
  const stack = ref<DesignerSnapshot[]>([])
  const index = ref(-1)
  const savedKey = ref('')

  const canUndo = computed(() => index.value > 0)
  const canRedo = computed(() => index.value >= 0 && index.value < stack.value.length - 1)

  function isDirty(current: DesignerSnapshot): boolean {
    return savedKey.value !== '' && snapshotKey(current) !== savedKey.value
  }

  /** 载入模板/保存成功后重置基线 */
  function reset(snapshot: DesignerSnapshot) {
    const snap = cloneSnapshot(snapshot)
    stack.value = [snap]
    index.value = 0
    savedKey.value = snapshotKey(snap)
  }

  /** 提交一次新的编辑 */
  function record(snapshot: DesignerSnapshot) {
    const snap = cloneSnapshot(snapshot)
    const key = snapshotKey(snap)
    if (index.value >= 0 && snapshotKey(stack.value[index.value]) === key) return
    const next = [...stack.value.slice(0, index.value + 1), snap]
    if (next.length > limit) next.splice(0, next.length - limit)
    stack.value = next
    index.value = next.length - 1
  }

  function undo(): DesignerSnapshot | null {
    if (!canUndo.value) return null
    index.value -= 1
    return cloneSnapshot(stack.value[index.value])
  }

  function redo(): DesignerSnapshot | null {
    if (!canRedo.value) return null
    index.value += 1
    return cloneSnapshot(stack.value[index.value])
  }

  return { canUndo, canRedo, isDirty, reset, record, undo, redo }
}
