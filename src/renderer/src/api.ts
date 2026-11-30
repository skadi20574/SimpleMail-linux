/** 渲染进程对 preload 暴露的 API 的类型化包装 */

import type {
  Account,
  AccountDraft,
  AppPaths,
  AppSettings,
  ArchiveDetection,
  ArchiveInspection,
  ComposeAttachment,
  ComposePayload,
  ExportFormat,
  ExportOptions,
  ExportProgress,
  ExportResult,
  Folder,
  FolderRole,
  ImportOptions,
  ImportProgress,
  ImportResult,
  MailDetail,
  MailListQuery,
  MailListResult,
  MailtoStatus,
  MailtoSetResult,
  SearchField,
  SearchCriteria,
  Rule,
  RuleDraft,
  RulePreview,
  SyncProgress,
  MailtoRequest,
  MailtoDelivery,
  DataDirInfo,
  DataDirProgress,
  DataDirMigrationResult,
  StorageUsage,
  VacuumResult
} from '@shared/types'

export type { DataDirInfo, DataDirProgress, DataDirMigrationResult, StorageUsage, VacuumResult }

export interface Contact {
  id: number
  email: string
  name: string
  useCount: number
  lastUsedAt: number
}

export interface FolderOpResult extends BatchOutcome {
  folderId?: number
  serverSynced?: boolean
}

export interface BatchOutcome {
  affected: number
  filesRemoved: number
  skipped: number
  errors: string[]
}

interface RawApi {
  accounts: {
    list(): Promise<Account[]>
    save(draft: AccountDraft): Promise<Account>
    /** 按 draft.protocol 测对应的收件通道，发信统一测 SMTP */
    test(draft: AccountDraft): Promise<{
      receive: { ok: boolean; error?: string }
      smtp: { ok: boolean; error?: string }
    }>
    remove(id: number): Promise<{ ok: boolean }>
  }
  folders: {
    list(accountId?: number): Promise<Folder[]>
    create(accountId: number, name: string, parentId?: number | null): Promise<FolderOpResult>
    rename(id: number, name: string): Promise<FolderOpResult>
    remove(id: number, mailMode: 'trash' | 'delete'): Promise<FolderOpResult>
    info(id: number): Promise<(Folder & { mailCount: number }) | null>
    /** 弹出原生右键菜单，返回用户选择的动作 */
    contextMenu(folderId: number): Promise<{ action: string } | null>
  }
  mails: {
    list(query: MailListQuery): Promise<MailListResult>
    get(id: number): Promise<MailDetail | undefined>
    markRead(id: number, unread: boolean): Promise<{ ok: boolean }>
    markFlagged(id: number, flagged: boolean): Promise<{ ok: boolean }>
    markFolderRead(folderId: number): Promise<{ ok: boolean }>
    move(id: number, folderId: number): Promise<{ ok: boolean }>
    /** 批量：permanent=true 为永久删除（Shift+Delete），否则移到垃圾箱 */
    deleteMany(ids: number[], permanent: boolean): Promise<BatchOutcome>
    markManyRead(ids: number[], unread: boolean): Promise<BatchOutcome>
    markManyFlagged(ids: number[], flagged: boolean): Promise<BatchOutcome>
    moveMany(ids: number[], folderId: number): Promise<BatchOutcome>
    /** 从垃圾箱还原到各自账户的收件箱 */
    restoreToInbox(ids: number[]): Promise<BatchOutcome>
    /** 为指定的邮件向服务器补下载正文 */
    fetchBody(ids: number[]): Promise<{ ok: number; failed: number; errors: string[] }>
    /** 撤回已发送：删除服务器「已发送」与本地副本（对方邮箱里的收不回来） */
    recall(ids: number[]): Promise<{ ok: number; failed: number; errors: string[] }>
    openWindow(mailId: number): Promise<{ ok: boolean }>
    contextMenu(payload: {
      mailIds: number[]
      activeMailId: number
      allRead: boolean | null
      allFlagged: boolean | null
      folders: { id: number; name: string; accountId: number }[]
      currentFolderId: number | null
      /** 当前文件夹的角色：trash 时给「还原」，sent 时给「撤回」 */
      currentFolderRole?: string | null
      /** 选中的邮件里有没有正文还没下载的 */
      anyMissingBody?: boolean
    }): Promise<{ action: string; folderId?: number } | null>
    remove(id: number): Promise<{ ok: boolean }>
    send(payload: ComposePayload): Promise<{ ok: boolean; error?: string; mailId?: number }>
    saveDraft(payload: ComposePayload): Promise<{ ok: boolean; error?: string; mailId?: number }>
    /** 记下「这封我回复/转发过」，列表上显示对应图标 */
    markReplied(id: number): Promise<{ ok: boolean }>
    markForwarded(id: number): Promise<{ ok: boolean }>
  }
  attachments: {
    saveAs(id: number): Promise<{ ok: boolean; path?: string; error?: string; canceled?: boolean }>
    open(id: number): Promise<{ ok: boolean; error?: string }>
    reveal(id: number): Promise<{ ok: boolean }>
    pick(): Promise<(ComposeAttachment & { size: number })[]>
    /** 粘贴/插入的图片：落盘成内嵌附件（返回带 contentId 的 ComposeAttachment） */
    savePastedImage(input: {
      filename: string
      contentType: string
      dataBase64: string
    }): Promise<ComposeAttachment | null>
    /** 选一张本地图片并读成 data URL */
    pickImageAsDataUrl(): Promise<{
      dataUrl: string
      filename: string
      contentType: string
      size: number
    } | null>
    /** 拖进来的文件 → 附件元数据（主进程做存在性校验） */
    addPaths(paths: string[]): Promise<{
      files: (ComposeAttachment & { size?: number })[]
      missing: string[]
    }>
    /** 取系统拖拽进来的 File 的真实路径 */
    pathForFile(file: File): string
  }
  sync: {
    start(accountId: number): Promise<{ ok: boolean; error?: string; already?: boolean }>
    abort(accountId: number): Promise<{ ok: boolean }>
    status(): Promise<{ running: boolean; accountId: number | null; lastProgress: SyncProgress | null }>
    autoStatus(): Promise<{ enabled: boolean; intervalMinutes: number; nextRunAt: number | null; running: boolean }>
    onProgress(cb: (p: SyncProgress) => void): () => void
    onFinished(cb: (p: { accountId: number; aborted: boolean }) => void): () => void
  }
  foxmail: {
    detect(path: string): Promise<ArchiveDetection>
    inspect(path: string, scan?: boolean): Promise<ArchiveInspection>
    import(options: ImportOptions): Promise<ImportResult>
    export(options: ExportOptions): Promise<ExportResult>
    onImportProgress(cb: (p: ImportProgress) => void): () => void
    onExportProgress(cb: (p: ExportProgress) => void): () => void
  }
  contacts: {
    list(query?: string): Promise<Contact[]>
    remember(entries: { email: string; name?: string }[]): Promise<number>
    remove(id: number): Promise<{ ok: boolean }>
    count(): Promise<number>
  }
  rules: {
    list(accountId?: number): Promise<Rule[]>
    save(draft: RuleDraft): Promise<Rule>
    remove(id: number): Promise<{ ok: boolean }>
    setEnabled(id: number, enabled: boolean): Promise<{ ok: boolean }>
    /** 试运行：只统计匹配结果，不执行任何动作 */
    preview(draft: RuleDraft, limit?: number): Promise<RulePreview>
    /** 对现有邮件重新套用全部规则 */
    runAll(accountId?: number): Promise<{ scanned: number; acted: number }>
  }
  archives: {
    list(accountId?: number): Promise<
      {
        id: number
        accountId: number
        tag: string
        sourcePath: string
        kind: string
        imported: number
        skipped: number
        failed: number
        createdAt: number
      }[]
    >
    remove(id: number): Promise<{ ok: boolean }>
  }
  settings: {
    get(): Promise<AppSettings>
    set(patch: Partial<AppSettings>): Promise<AppSettings>
  }
  app: {
    paths(): Promise<AppPaths>
    stats(): Promise<{
      mails: number
      accounts: number
      attachmentBytes: number
      attachmentCount: number
      dbBytes: number
      version: string
    }>
    openPath(path: string): Promise<{ ok: boolean; error?: string }>
    pickDirectory(title?: string): Promise<string | null>
    pickArchive(): Promise<string | null>
    pickFile(filters?: { name: string; extensions: string[] }[]): Promise<string | null>
    openExternal(url: string): Promise<{ ok: boolean; error?: string }>
    installInfo(): Promise<{
      kind: 'deb' | 'appimage' | 'portable' | 'unknown'
      appPath: string
      packageName: string
      dataDir: string
      manualCommand: string
      hasPkexec: boolean
    }>
    uninstall(): Promise<{ ok: boolean; error?: string }>
    wipeData(): Promise<{ ok: boolean; error?: string }>
    restart(): Promise<{ ok: boolean; relaunched: boolean }>
    /** 默认邮件程序（mailto: 处理程序） */
    mailtoStatus(): Promise<MailtoStatus>
    mailtoSetDefault(): Promise<MailtoSetResult>
    /** 数据目录位置与迁移 */
    dataDir(): Promise<DataDirInfo>
    storage(): Promise<StorageUsage>
    vacuum(): Promise<VacuumResult>
    dataDirCheck(target: string): Promise<{ ok: boolean; error?: string; needBytes?: number; freeBytes?: number }>
    dataDirMigrate(target: string): Promise<DataDirMigrationResult>
    dataDirRemoveOld(dir: string): Promise<{ ok: boolean; error?: string }>
    onDataDirProgress(cb: (p: DataDirProgress) => void): () => void
  }
  /**
   * 系统把 mailto: 链接交给我们时触发（首次启动带链接、或程序已在运行时
   * 由第二个实例转交）。返回取消订阅函数。
   */
  mailto: {
    onOpen(cb: (delivery: MailtoDelivery) => void): () => void
    take(): Promise<MailtoDelivery | null>
    ack(id: number): Promise<{ ok: boolean }>
  }
}

declare global {
  interface Window {
    api: RawApi
  }
  /** 由 electron.vite.config.ts 在编译期注入的应用版本号 */
  const __APP_VERSION__: string
}

export const api: RawApi = window.api

export type {
  Account,
  AccountDraft,
  AppSettings,
  ArchiveDetection,
  ArchiveInspection,
  ComposeAttachment,
  ComposePayload,
  ExportFormat,
  ExportOptions,
  ExportProgress,
  ExportResult,
  Folder,
  FolderRole,
  ImportOptions,
  ImportProgress,
  ImportResult,
  MailDetail,
  MailListQuery,
  MailListResult,
  MailProtocol,
  MailSummary,
  MailtoStatus,
  MailtoSetResult,
  SearchField,
  SearchCriteria,
  Rule,
  RuleDraft,
  RulePreview,
  RuleCondition,
  RuleField,
  RuleOperator,
  RuleAction,
  AttachmentMeta,
  SyncProgress
} from '@shared/types'
