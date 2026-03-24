import { createRouter, createWebHashHistory } from 'vue-router'
import DataSpacesView from '@/views/DataSpacesView.vue'
import ConnectionsView from '@/views/ConnectionsView.vue'

const router = createRouter({
  // Hash-History: funktioniert ohne server-seitige URL-Rewrite-Regeln im IIS
  history: createWebHashHistory(),
  routes: [
    {
      path: '/',
      redirect: '/dataspaces',
    },
    {
      path: '/dataspaces',
      name: 'dataspaces',
      component: DataSpacesView,
    },
    {
      path: '/connections',
      name: 'connections',
      component: ConnectionsView,
    },
  ],
})

export default router
