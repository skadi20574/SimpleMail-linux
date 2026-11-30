/**
 * 邮件右键菜单里「按情况出现」的那几项，什么时候该出现。
 *
 * 单独抽出来的原因：菜单本身是 Electron 原生菜单，自检没法去点；
 * 但「什么情况下出现哪些项」是纯逻辑，抽出来就能直接测。
 */

export interface MailMenuContextFlags {
  /** 当前在垃圾箱里 */
  inTrash: boolean
  /** 当前在「已发送」里 */
  inSent: boolean
  /** 多选（>1 封） */
  multi: boolean
  /** 选中的邮件里有正文还没下载的 */
  anyMissingBody: boolean
}

export type ExtraMailAction = 'restore' | 'recall' | 'fetchBody'

export function extraMailMenuActions(flags: MailMenuContextFlags): ExtraMailAction[] {
  const out: ExtraMailAction[] = []
  if (flags.inTrash) out.push('restore')
  // 撤回一次只针对一封（批量撤回没有意义，也容易误操作）
  if (flags.inSent && !flags.multi) out.push('recall')
  if (flags.anyMissingBody) out.push('fetchBody')
  return out
}
