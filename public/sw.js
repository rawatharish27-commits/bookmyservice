self.addEventListener('push',event=>{
 event.waitUntil(self.registration.showNotification('BookMyService',{body:'New activity. Open your account to view it.',icon:'/icon-192.png',tag:'bms'}))
})
self.addEventListener('notificationclick',event=>{
 event.notification.close()
 event.waitUntil(self.clients.openWindow('/?alerts=1'))
})
