/**
 * Plugin-manager view: the profile's installed plugin stack — package name,
 * version, built-in vs user-installed, install source and install time.
 *
 * Data comes from the host's /sidebar/api plugins.list route, which reads
 * the profile's package.json (dsh.profile.bundles) plus each installed
 * package's node_modules entry at request time — nothing is cached in the
 * client, and the list is re-fetched every time the tab becomes visible so
 * a re-install / update between visits shows up on the next open.
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import clsx from 'clsx'
import { api, type SidebarPluginInfo } from './api.ts'
import { isZh, t } from './locales.ts'
import css from './plugin-manager.module.css'

/** Format an install timestamp as a locale-aware local date-time string. */
function formatInstalledAt(ms: number): string {
  return new Date(ms).toLocaleString(isZh() ? 'zh-CN' : undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** Human label for the dependency spec that installed a plugin. */
function sourceLabel(spec: string | undefined): string {
  if (spec === undefined || spec === '' || spec === 'npm') return t('pluginsSourceNpm')
  if (spec.startsWith('github:')) return t('pluginsSourceGithub')
  if (spec.startsWith('link:') || spec.startsWith('file:')) return t('pluginsSourceLocal')
  if (spec.startsWith('workspace:')) return t('pluginsSourceWorkspace')
  return t('pluginsSourceUnknown')
}

export function PluginManagerView(props: { visible: boolean }): ReactNode {
  const { visible } = props
  const [plugins, setPlugins] = useState<SidebarPluginInfo[] | null>(null)
  const [profileDir, setProfileDir] = useState<string | undefined>(undefined)
  const [failed, setFailed] = useState(false)
  const inflightRef = useRef(false)

  const load = useCallback((): void => {
    if (inflightRef.current) return
    inflightRef.current = true
    setFailed(false)
    api.pluginsList()
      .then((result) => {
        setPlugins(result.plugins)
        setProfileDir(result.profileDir)
        inflightRef.current = false
      })
      .catch(() => {
        setFailed(true)
        inflightRef.current = false
      })
  }, [])

  // Fetch on first mount and whenever the tab becomes visible again (a
  // re-install/update between visits is reflected on the next open).
  useEffect(() => {
    if (visible) load()
  }, [visible, load])

  return (
    <div className={css.list}>
      <div className={css.toolbar}>
        <span className={css.profileDir} title={profileDir}>
          {profileDir ?? ''}
        </span>
        <button
          type="button"
          className={css.refresh}
          onClick={() => load()}
          disabled={inflightRef.current}
        >
          {t('pluginsRefresh')}
        </button>
      </div>
      {plugins === null ? (
        <div className={css.state}>
          {failed ? (
            <span className={css.stateError}>{t('pluginsLoadFailed')}</span>
          ) : (
            t('pluginsLoading')
          )}
        </div>
      ) : plugins.length === 0 ? (
        <div className={css.state}>{t('pluginsEmpty')}</div>
      ) : (
        plugins.map((plugin) => (
          <div key={plugin.name} className={css.row}>
            <div className={css.rowHead}>
              <span className={css.name} title={plugin.name}>
                {plugin.name}
              </span>
              <span className={css.version}>{plugin.version ?? t('pluginsUnavailable')}</span>
            </div>
            <div className={css.meta}>
              <span className={clsx(css.badge, plugin.builtin ? css.badgeBuiltin : css.badgeUser)}>
                {plugin.builtin ? t('pluginsBuiltin') : t('pluginsUser')}
              </span>
              <span className={css.metaText}>
                {t('pluginsSource')}{sourceLabel(plugin.spec)}
              </span>
              {plugin.installedAt !== undefined && (
                <span className={css.metaText}>
                  {t('pluginsInstalledAt')}{formatInstalledAt(plugin.installedAt)}
                </span>
              )}
            </div>
            {plugin.description !== undefined && plugin.description !== '' && (
              <div className={css.desc} title={plugin.description}>
                {plugin.description}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  )
}
