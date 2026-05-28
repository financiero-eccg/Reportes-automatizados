import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { fetchSheetPreviews, fetchClientDataWithMapping } from '../services/driveService'
import { buildFinancialTree, extractUniqueCategories, categoriesToPills } from '../utils/financialMapper'

export const useClientStore = create(
  persist(
    (set, get) => ({
      clients: [],
      activeView: 'dashboard',
      activeClientId: null,
      mappingModal: null,

      addClient: (client) => set((s) => ({
        clients: [...s.clients, {
          ...client,
          id: Date.now().toString(),
          status: 'pending',
          driveData: null,
          categories: [],
          financialTree: null,
          sheetMapping: null,
          reports: [],
          schema: { er: [], balance: { activo: [], pasivo: [], capital: [] }, razones: [] },
          lastReport: '—',
          lastPeriod: '—',
          lastUpdate: '—',
        }]
      })),

      removeClient: (id) => set((s) => ({
        clients: s.clients.filter(c => c.id !== id)
      })),

      setActiveView: (view, clientId = null) => set({
        activeView: view,
        activeClientId: clientId,
      }),

      updateSchema: (clientId, schema) => set((s) => ({
        clients: s.clients.map(c => c.id === clientId ? { ...c, schema } : c)
      })),

      generateReport: (clientId, periodoLabel) => {
        const client = get().clients.find(c => c.id === clientId)
        if (!client) return false

        const reportId = `${client.code}_${Date.now()}`

        const newReport = {
          id: reportId,
          label: `${client.code} — ${new Date().toLocaleDateString('es-MX', { month: 'short', year: 'numeric' })}`,
          generatedAt: new Date().toISOString(),
          period: periodoLabel ?? '—',
        }

        set(s => ({
          clients: s.clients.map(c => c.id === clientId ? {
            ...c,
            reports: [newReport],
            lastReport: newReport.label,
            lastPeriod: periodoLabel ?? '—',
            lastUpdate: new Date().toLocaleDateString('es-MX', {
              day: '2-digit', month: 'short', year: 'numeric'
            }),
          } : c)
        }))
        return true
      },

      startFetchData: async (clientId) => {
        const client = get().clients.find(c => c.id === clientId)
        if (!client) return
        set(s => ({ clients: s.clients.map(c => c.id === clientId ? { ...c, status: 'loading' } : c) }))
        try {
          const previews = await fetchSheetPreviews(client.sheetId)
          set({ mappingModal: { clientId, previews } })
          set(s => ({ clients: s.clients.map(c => c.id === clientId ? { ...c, status: 'mapping' } : c) }))
        } catch (err) {
          set(s => ({ clients: s.clients.map(c => c.id === clientId ? { ...c, status: 'error', errorMsg: err.message } : c) }))
        }
      },

      closeMappingModal: () => set({ mappingModal: null }),

      confirmMapping: async (clientId, mapping) => {
        const client = get().clients.find(c => c.id === clientId)
        if (!client) return
        set({ mappingModal: null })
        set(s => ({ clients: s.clients.map(c => c.id === clientId ? { ...c, status: 'loading', sheetMapping: mapping } : c) }))
        try {
          const driveData = await fetchClientDataWithMapping(client.sheetId, mapping)
          const tree = buildFinancialTree(driveData)
          const uniqueCats = extractUniqueCategories(tree)
          const categories = categoriesToPills(uniqueCats, driveData.meta)
          set(s => ({
            clients: s.clients.map(c => c.id === clientId ? {
              ...c,
              status: 'ok',
              driveData,
              financialTree: tree,
              categories,
              lastUpdate: new Date().toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' }),
            } : c)
          }))
        } catch (err) {
          set(s => ({
            clients: s.clients.map(c => c.id === clientId ? { ...c, status: 'error', errorMsg: err.message } : c)
          }))
        }
      },

      reDetect: async (clientId) => {
        const client = get().clients.find(c => c.id === clientId)
        if (!client) return
        if (client.sheetMapping) {
          await get().confirmMapping(clientId, client.sheetMapping)
        } else {
          await get().startFetchData(clientId)
        }
      },
    }),
    {
      name: 'reportes-financieros-storage',
      // Se persiste todo el estado del cliente incluyendo driveData y financialTree.
      // Los estados de carga activa ('loading' / 'mapping') se revierten a 'pending'
      // para que el usuario sepa que debe recargar los datos si la página se refrescó
      // en medio de una operación.
      partialize: (state) => ({
        clients: state.clients.map(c => ({
          ...c,
          // Si la carga fue interrumpida por un refresh, volver a 'pending'
          status: c.status === 'loading' || c.status === 'mapping' ? 'pending' : c.status,
          // mappingModal no se persiste (es UI efímera)
          mappingModal: null,
        })),
      }),
    }
  )
)
