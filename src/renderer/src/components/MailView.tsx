import { useEffect, useMemo, useRef, useState } from 'react'
import { api, type AttachmentMeta, type MailDetail } from '../api'
import { formatFullDate, formatSize, prepareHtmlBody, wrapHtmlDocument } from '../utils'
import Icon from './Icon'
import { isRealAttachment } from '@shared/attachments'
import { externalUrlFromHref } from '@shared/mailto'

interface Props {
  mail: MailDetail | null
  allowRemoteImages: boolean
  onToggleRemote: () => void
  onReply: (mail: MailDetail) => void
  onReplyAll: (mail: MailDetail) => void
  onForward: (mail: MailDetail) => void
  onOpenAttachment: (id: number) => void
  onSaveAttachment: (id: number) => void
  onRevealAttachment: (id: number) => void
  onToggleFlag: (mail: MailDetail) => void
  /** 补下载正文（可选：独立读信窗口里没有这个入口） */
  onFetchBody?: (mail: MailDetail) => void
}

export default function MailView(props: Props): JSX.Element {
  const { mail } = props
  const [showHeaders, setShowHeaders] = useState(false)
  const frameRef = useRef<HTMLIFrameElement>(null)
  /**
   * 把「点击链接交给系统浏览器」的监听重新挂到 iframe 当前文档上。
   *
   * 为什么需要它单独存在：srcDoc 渲染会**换掉** iframe 里的 document，
   * 早期挂在 about:blank 上的监听随之失效（表现为「链接点了没反应」）。
   * 所以除了 effect 里挂一次，还要在 iframe 的 onLoad 里再挂一次 ——
   * 那一刻拿到的才是真正装着正文的那个 document。
   */
  const attachLinkGuardRef = useRef<() => void>(() => {})


  const doc = useMemo(() => {
    if (!mail) return ''
    if (mail.bodyHtml) {
      return wrapHtmlDocument(
        prepareHtmlBody(mail.bodyHtml, mail.attachments, props.allowRemoteImages)
      )
    }
    return ''
  }, [mail, props.allowRemoteImages])

  /**
   * 让正文里的链接「点得动」。
   *
   * 正文是放在 `<iframe sandbox="allow-same-origin">` 里渲染的 —— 沙箱故意
   * 不给 allow-scripts（邮件自带的脚本一律不许跑），也不给 allow-popups，
   * 于是里面的 `<a>` 点了没反应，或者把阅读窗自己导航到网页上去。
   *
   * 解法：沙箱保留了 allow-same-origin，父窗口可以直接拿到 iframe 的
   * document，于是在父窗口挂一个捕获阶段的 click 监听，拦下链接后交给
   * 系统浏览器打开（mailto: 会走系统默认邮件程序，也就是本程序）。
   * 这样既不用给 iframe 开脚本权限，也不用改 CSP。
   */
  useEffect(() => {
    const frame = frameRef.current
    if (!frame || !doc) return

    const onClick = (e: MouseEvent): void => {
      const target = e.target as HTMLElement | null
      const anchor = target?.closest?.('a') as HTMLAnchorElement | null
      if (!anchor) return
      const url = externalUrlFromHref(anchor.getAttribute('href'))
      // 不是外链（页内锚点、cid:、javascript: 之类）就什么都不做
      if (!url) return
      // 必须拦住默认行为：不拦的话 iframe 会自己导航到那个网页上，
      // 阅读窗直接变成浏览器，邮件就被顶掉了
      e.preventDefault()
      e.stopPropagation()
      void api.app.openExternal(url)
    }

    const attach = (): void => {
      const docEl = frame.contentDocument
      if (!docEl) return
      // 同一个 (type, listener, capture) 重复添加是幂等的，重复调用无副作用
      docEl.addEventListener('click', onClick, true)
    }
    attachLinkGuardRef.current = attach
    // srcDoc 的内容在 load 之后才可访问；有的情况下 load 已经过去了，再补一次
    frame.addEventListener('load', attach)
    attach()
    return () => {
      frame.removeEventListener('load', attach)
      frame.contentDocument?.removeEventListener('click', onClick, true)
    }
  }, [doc])

  if (!mail) {
    return (
      <div className="empty">
        <div className="big">
          <Icon name="mail" size={44} />
        </div>
        <div>从上方列表选择一封邮件进行阅读</div>
        <div style={{ fontSize: 11.5 }}>所有邮件都保存在本地，断网也能查看</div>
      </div>
    )
  }

  // 与列表上的回形针用同一套判定（src/shared/attachments.ts），
  // 保证「图标说有附件」和「这里能列出来」永远一致
  const attachments: AttachmentMeta[] = mail.attachments.filter(isRealAttachment)

  return (
    <div className="preview">
      <div className="preview-head">
        <div className="preview-subject">{mail.subject || '(无主题)'}</div>
        <div className="preview-meta">
          <span className="k">发件人</span>
          <span className="v" title={mail.fromAddr}>
            {mail.fromName ? `${mail.fromName} <${mail.fromAddr}>` : mail.fromAddr}
          </span>
          <span className="k">收件人</span>
          <span className="v" title={mail.toText}>
            {mail.toText || '(无)'}
          </span>
          {mail.ccText && (
            <>
              <span className="k">抄送</span>
              <span className="v" title={mail.ccText}>
                {mail.ccText}
              </span>
            </>
          )}
          <span className="k">时间</span>
          <span className="v">
            {formatFullDate(mail.date)}
            {mail.archiveTag && (
              <span className="tag" style={{ marginLeft: 8 }}>
                存档：{mail.archiveTag}
              </span>
            )}
          </span>
        </div>

        <div style={{ marginTop: 8, display: 'flex', gap: 6, alignItems: 'center' }}>
          <button className="btn" onClick={() => props.onReply(mail)}>
            回复
          </button>
          <button className="btn" onClick={() => props.onReplyAll(mail)}>
            回复全部
          </button>
          <button className="btn" onClick={() => props.onForward(mail)}>
            转发
          </button>
          <button className="btn" onClick={() => props.onToggleFlag(mail)}>
            {mail.flagged ? '取消星标' : '加星标'}
          </button>
          <span className="spacer" style={{ flex: 1 }} />
          {mail.bodyHtml && (
            <button className="btn" onClick={props.onToggleRemote} title="远程图片可能是跟踪像素">
              {props.allowRemoteImages ? '禁止远程图片' : '显示远程图片'}
            </button>
          )}
          <button className="btn" onClick={() => setShowHeaders((v) => !v)}>
            {showHeaders ? '隐藏原始头' : '查看原始头'}
          </button>
        </div>
      </div>

      {showHeaders && (
        <div
          style={{
            flex: '0 0 auto',
            maxHeight: 200,
            overflow: 'auto',
            borderBottom: '1px solid var(--border)',
            background: '#fbfcfd',
            padding: '10px 16px'
          }}
        >
          <div className="mono" style={{ whiteSpace: 'pre-wrap' }}>
            {mail.rawHeaders || '(本地未保存原始头)'}
          </div>
        </div>
      )}

      {attachments.length > 0 && (
        <div className="attachbar">
          <span style={{ color: 'var(--muted)', alignSelf: 'center' }}>
            附件（{attachments.length}）：
          </span>
          {attachments.map((a) => (
            <span
              key={a.id}
              className="attachchip"
              title={`${a.filename}\n点击打开，右键可另存为`}
              onClick={() => props.onOpenAttachment(a.id)}
              onContextMenu={(e) => {
                e.preventDefault()
                props.onSaveAttachment(a.id)
              }}
            >
              <Icon name="paperclip" size={13} />
              <span className="fname">{a.filename}</span>
              <span className="fsize">{formatSize(a.size)}</span>
              <button
                className="iconbtn"
                title="在文件管理器中显示"
                onClick={(e) => {
                  e.stopPropagation()
                  props.onRevealAttachment(a.id)
                }}
              >
                <Icon name="folderOpen" size={13} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="preview-body">
        {mail.bodyHtml ? (
          <iframe
            ref={frameRef}
            onLoad={() => attachLinkGuardRef.current()}
            title="邮件正文"
            // 沙箱保留 allow-same-origin，父窗口才能拦下正文里的链接点击；
            // 依然不给 allow-scripts —— 邮件自带的脚本一律不许跑
            sandbox="allow-same-origin"
            srcDoc={doc}
            referrerPolicy="no-referrer"
          />
        ) : (
          <div className="preview-text">
            {mail.hasBody && mail.bodyText ? (
              mail.bodyText
            ) : (
              <div className="missingbody">
                <div>这封邮件的正文还没有下载到本机。</div>
                {props.onFetchBody && (
                  <button className="btn primary" onClick={() => props.onFetchBody?.(mail)}>
                    立即补下载
                  </button>
                )}
                <div className="hint">
                  收件箱之外的文件夹（垃圾箱等）默认不自动补正文；也可以等下一轮同步自动补齐。
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
