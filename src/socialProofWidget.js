(function () {
    let container = document.getElementById('social-proof-container');
    if (!container) {
        container = document.createElement('div');
        container.id = 'social-proof-container';
        container.style.position = 'fixed';
        container.style.bottom = '20px';
        container.style.right = '20px';
        container.style.width = '300px';
        container.style.zIndex = '9999';
        document.body.appendChild(container);
    }

    // Keep track of displayed events
    const displayedEvents = new Set();

    // Fetch events from backend
    async function fetchEvents() {
        try {
            const res = await fetch('http://localhost:3000/api/events/recent'); // update for prod URL
            if (!res.ok) throw new Error(`HTTP error! status: ${res.status}`);
            const data = await res.json();

            if (!data.ok || !Array.isArray(data.events)) return;

            data.events.forEach(e => {
                // Use event_id if available, else create synthetic unique ID
                const id = e.event_id || `${e.product_id}_${e.received_at}`;
                if (!displayedEvents.has(id)) {
                    displayedEvents.add(id);

                    // Create notification element
                    const div = document.createElement('div');
                    div.textContent = `${e.display_name || e.product_id || 'Unknown'} - ${e.amount ?? 0} ${e.currency ?? ''}`;
                    div.style.background = 'rgba(0,0,0,0.85)';
                    div.style.color = 'white';
                    div.style.marginTop = '5px';
                    div.style.padding = '8px';
                    div.style.borderRadius = '5px';
                    div.style.fontSize = '14px';
                    div.style.boxShadow = '0 2px 6px rgba(0,0,0,0.3)';
                    div.style.opacity = '0';
                    div.style.transition = 'opacity 0.5s';

                    container.appendChild(div);

                    // Fade in
                    requestAnimationFrame(() => {
                        div.style.opacity = '1';
                    });

                    // Fade out and remove after 5 seconds
                    setTimeout(() => {
                        div.style.opacity = '0';
                        div.addEventListener('transitionend', () => {
                            container.removeChild(div);
                        });
                    }, 5000);
                }
            });
        } catch (err) {
            console.error('Error fetching events:', err);
        }
    }

    // Poll every 5 seconds
    fetchEvents();
    setInterval(fetchEvents, 5000);
})();
