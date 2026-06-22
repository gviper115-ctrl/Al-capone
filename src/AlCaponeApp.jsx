import React, { useState, useEffect, useRef } from 'react';

const REVENUE_SHARE_PERCENTAGE = 10; // Easily adjustable
const STORAGE_KEY = 'al_capone_bookings';

const EVENTS = [
  { id: 'notorious-saturdays', name: 'Notorious Saturdays', act: 'DJ Saye live', date: 'Sat, 27 Jun', time: '10:00 PM', ticketPrice: 1000 },
  { id: 'queens-kings', name: 'Queens & Kings Night', act: 'Guest DJ lineup', date: 'Fri, 3 Jul', time: '9:00 PM', ticketPrice: 1500 },
  { id: 'coastal-heatwave', name: 'Coastal Heatwave', act: 'Live performance', date: 'Sat, 11 Jul', time: '10:00 PM', ticketPrice: 2000 },
];

const TABLES = [
  { id: 'bar-side', name: 'Bar-side standing', capacity: 4, price: 5000 },
  { id: 'vip-booth', name: 'VIP booth', capacity: 6, price: 15000 },
  { id: 'notorious-suite', name: 'Notorious suite', capacity: 10, price: 35000 },
];

const MENU = {
  'Signature cocktails': [
    { name: 'Notorious Old Fashioned', price: 1200 },
    { name: 'Legendary Vibes Mojito', price: 1000 },
    { name: 'Capone Sour', price: 1100 },
  ],
  'Bottles': [
    { name: 'Hennessy VS', price: 8500 },
    { name: 'Moët Ice Imperial', price: 14000 },
    { name: 'Belaire Rose', price: 6500 },
  ],
  'Bites': [
    { name: 'Loaded nachos', price: 800 },
    { name: 'Grilled prawns skewers', price: 1500 },
  ],
};

const generateConfirmationCode = () => {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
};

const formatCurrency = (amount) => {
  return `KSh ${amount.toLocaleString('en-KE')}`;
};

const loadBookings = () => {
  try {
    if (window.storage && typeof window.storage.get === 'function') {
      const data = window.storage.get(STORAGE_KEY);
      return data ? JSON.parse(data) : [];
    }
  } catch (e) {
    console.error('Error loading bookings:', e);
  }
  return [];
};

const saveBookings = (bookings) => {
  try {
    if (window.storage && typeof window.storage.set === 'function') {
      window.storage.set(STORAGE_KEY, JSON.stringify(bookings), true);
    }
  } catch (e) {
    console.error('Error saving bookings:', e);
  }
};

export default function AlCaponeApp() {
  const [activeTab, setActiveTab] = useState('menu');
  const [bookings, setBookings] = useState([]);
  const [confirmationState, setConfirmationState] = useState(null);

  // Book table state
  const [tableStep, setTableStep] = useState(1);
  const [selectedTableEvent, setSelectedTableEvent] = useState(null);
  const [selectedTable, setSelectedTable] = useState(null);
  const [tableFormData, setTableFormData] = useState({ name: '', phone: '', guests: 2 });

  // Tickets state
  const [ticketsStep, setTicketsStep] = useState(1);
  const [selectedTicketEvent, setSelectedTicketEvent] = useState(null);
  const [ticketQuantity, setTicketQuantity] = useState(1);
  const [ticketsFormData, setTicketsFormData] = useState({ name: '', phone: '' });

  // Payment state
  const [paymentFlow, setPaymentFlow] = useState(null);
  const [paymentStage, setPaymentStage] = useState('phone');
  const [paymentPhone, setPaymentPhone] = useState('');
  const paymentTimeoutRef = useRef(null);

  useEffect(() => {
    const initialBookings = loadBookings();
    setBookings(initialBookings);
  }, []);

  const handlePaymentSubmit = (type, amount) => {
    if (type === 'table') {
      setPaymentFlow({
        type: 'table',
        event: selectedTableEvent,
        table: selectedTable,
        formData: tableFormData,
        amount,
      });
    } else {
      setPaymentFlow({
        type: 'ticket',
        event: selectedTicketEvent,
        quantity: ticketQuantity,
        formData: ticketsFormData,
        amount,
      });
    }
    setPaymentStage('phone');
    setPaymentPhone('');
  };

  const handlePaymentRequest = () => {
    if (!paymentPhone) return;
    setPaymentStage('stk-push');
    paymentTimeoutRef.current = setTimeout(() => {
      setPaymentStage('confirming');
      paymentTimeoutRef.current = setTimeout(() => {
        setPaymentStage('success');
        paymentTimeoutRef.current = setTimeout(() => {
          completeBooking();
        }, 1500);
      }, 2000);
    }, 1000);
  };

  const completeBooking = () => {
    const code = generateConfirmationCode();
    const booking = {
      code,
      type: paymentFlow.type,
      eventName: paymentFlow.type === 'table' ? selectedTableEvent.name : selectedTicketEvent.name,
      eventId: paymentFlow.type === 'table' ? selectedTableEvent.id : selectedTicketEvent.id,
      details: paymentFlow.type === 'table'
        ? { tableName: selectedTable.name, capacity: selectedTable.capacity }
        : { quantity: ticketQuantity },
      guestName: paymentFlow.type === 'table' ? tableFormData.name : ticketsFormData.name,
      phone: paymentFlow.type === 'table' ? tableFormData.phone : ticketsFormData.phone,
      amount: paymentFlow.amount,
      timestamp: new Date().toISOString(),
      status: 'confirmed',
    };

    const updatedBookings = [booking, ...bookings];
    setBookings(updatedBookings);
    saveBookings(updatedBookings);

    setConfirmationState(booking);
    resetFlows();
  };

  const resetFlows = () => {
    setPaymentFlow(null);
    setPaymentStage('phone');
    setPaymentPhone('');
    setTableStep(1);
    setSelectedTableEvent(null);
    setSelectedTable(null);
    setTableFormData({ name: '', phone: '', guests: 2 });
    setTicketsStep(1);
    setSelectedTicketEvent(null);
    setTicketQuantity(1);
    setTicketsFormData({ name: '', phone: '' });
  };

  const handleBackToEvents = () => {
    setConfirmationState(null);
    setActiveTab('menu');
  };

  const totalRevenue = bookings.reduce((sum, b) => sum + b.amount, 0);
  const tablesBooked = bookings.filter(b => b.type === 'table').length;
  const ticketsSold = bookings.reduce((sum, b) => (b.type === 'ticket' ? sum + b.details.quantity : sum), 0);
  const ownerShare = Math.round(totalRevenue * (REVENUE_SHARE_PERCENTAGE / 100));

  const styles = {
    container: {
      minHeight: '100vh',
      background: '#0B0908',
      color: '#F1E9D8',
      fontFamily: "'Inter', sans-serif",
      display: 'flex',
      flexDirection: 'column',
    },
    header: {
      textAlign: 'center',
      padding: '2rem 1rem 1.5rem',
      borderBottom: '1px solid rgba(201, 162, 75, 0.18)',
    },
    wordmark: {
      fontSize: '2.5rem',
      fontFamily: "'Playfair Display', serif",
      fontWeight: 700,
      letterSpacing: '-0.02em',
      marginBottom: '0.25rem',
    },
    tagline: {
      fontSize: '0.7rem',
      letterSpacing: '0.15em',
      color: '#C9A24B',
      textTransform: 'uppercase',
      marginBottom: '1.5rem',
    },
    tabBar: {
      display: 'flex',
      justifyContent: 'center',
      gap: '2rem',
      borderBottom: '1px solid rgba(201, 162, 75, 0.18)',
      paddingBottom: '1rem',
      padding: '0 1rem 1rem',
      flexWrap: 'wrap',
    },
    tab: {
      cursor: 'pointer',
      fontSize: '0.95rem',
      padding: '0.5rem 0',
      borderBottom: '3px solid transparent',
      transition: 'all 0.2s ease',
      background: 'none',
      border: 'none',
      color: '#B8AD96',
    },
    tabActive: {
      color: '#C9A24B',
      borderBottomColor: '#C9A24B',
    },
    content: {
      flex: 1,
      padding: '2rem 1rem',
      maxWidth: '100%',
      margin: '0 auto',
      width: '100%',
      maxWidth: '600px',
    },
    card: {
      background: '#1C1714',
      border: '1px solid rgba(201, 162, 75, 0.18)',
      borderRadius: '8px',
      padding: '1.25rem',
      marginBottom: '1rem',
    },
    cardSelected: {
      borderColor: '#C9A24B',
      background: '#15110E',
    },
    button: {
      padding: '0.75rem 1.5rem',
      borderRadius: '6px',
      fontSize: '0.95rem',
      fontWeight: 500,
      cursor: 'pointer',
      transition: 'all 0.2s ease',
      border: 'none',
      fontFamily: "'Inter', sans-serif",
    },
    buttonPrimary: {
      background: '#C9A24B',
      color: '#0B0908',
      fontWeight: 600,
    },
    buttonSecondary: {
      background: 'transparent',
      border: '1px solid #C9A24B',
      color: '#C9A24B',
    },
    buttonDisabled: {
      opacity: 0.4,
      cursor: 'not-allowed',
    },
    buttonGroup: {
      display: 'flex',
      gap: '0.75rem',
      marginTop: '1.5rem',
    },
    label: {
      fontSize: '0.85rem',
      color: '#B8AD96',
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      marginBottom: '0.5rem',
      display: 'block',
    },
    input: {
      width: '100%',
      padding: '0.75rem',
      background: '#15110E',
      border: '1px solid rgba(201, 162, 75, 0.18)',
      borderRadius: '6px',
      color: '#F1E9D8',
      fontFamily: "'Inter', sans-serif",
      fontSize: '0.95rem',
      marginBottom: '1rem',
      boxSizing: 'border-box',
    },
    formGroup: {
      marginBottom: '1rem',
    },
    heading: {
      fontSize: '1.5rem',
      fontFamily: "'Playfair Display', serif",
      marginBottom: '1.5rem',
      color: '#C9A24B',
    },
    secondaryHeading: {
      fontSize: '1.1rem',
      fontFamily: "'Playfair Display', serif",
      marginBottom: '1rem',
      marginTop: '1.5rem',
      color: '#F1E9D8',
    },
    priceTag: {
      color: '#C9A24B',
      fontFamily: "'Playfair Display', serif",
      fontSize: '1.1rem',
      fontWeight: 600,
    },
    footer: {
      textAlign: 'center',
      fontSize: '0.7rem',
      color: '#B8AD96',
      padding: '1.5rem 1rem',
      borderTop: '1px solid rgba(201, 162, 75, 0.18)',
      marginTop: 'auto',
    },
    eventCard: {
      background: '#1C1714',
      border: '1px solid rgba(201, 162, 75, 0.18)',
      borderRadius: '8px',
      padding: '1rem',
      marginBottom: '1rem',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
    },
    stepIndicator: {
      fontSize: '0.85rem',
      color: '#B8AD96',
      marginBottom: '1.5rem',
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
    },
    menuCategory: {
      display: 'inline-block',
      background: '#15110E',
      border: '1px solid rgba(201, 162, 75, 0.18)',
      borderRadius: '20px',
      padding: '0.5rem 1rem',
      fontSize: '0.8rem',
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      color: '#B8AD96',
      marginBottom: '1rem',
      marginRight: '0.5rem',
    },
    menuItem: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '0.75rem 0',
      borderBottom: '1px solid rgba(201, 162, 75, 0.1)',
    },
    menuItemName: {
      fontSize: '0.95rem',
    },
    statCard: {
      background: '#1C1714',
      border: '1px solid rgba(201, 162, 75, 0.18)',
      borderRadius: '8px',
      padding: '1rem',
      textAlign: 'center',
      flex: 1,
    },
    statValue: {
      fontSize: '1.5rem',
      color: '#C9A24B',
      fontFamily: "'Playfair Display', serif",
      fontWeight: 600,
      marginTop: '0.5rem',
    },
    statLabel: {
      fontSize: '0.75rem',
      color: '#B8AD96',
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
    },
    confirmationCircle: {
      width: '120px',
      height: '120px',
      margin: '0 auto 2rem',
      borderRadius: '50%',
      background: 'linear-gradient(135deg, #8A2331 0%, #C0394B 100%)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '3rem',
      transform: 'rotate(-15deg)',
    },
    confirmationCode: {
      fontSize: '2rem',
      fontFamily: "'Playfair Display', serif",
      fontWeight: 700,
      color: '#C9A24B',
      letterSpacing: '0.2em',
      textAlign: 'center',
      marginBottom: '1.5rem',
    },
    paymentModal: {
      background: '#1C1714',
      border: '1px solid rgba(201, 162, 75, 0.18)',
      borderRadius: '8px',
      padding: '2rem 1.5rem',
      textAlign: 'center',
      marginBottom: '1rem',
    },
    spinner: {
      display: 'inline-block',
      width: '40px',
      height: '40px',
      border: '3px solid rgba(201, 162, 75, 0.3)',
      borderTop: '3px solid #C9A24B',
      borderRadius: '50%',
      animation: 'spin 1s linear infinite',
      marginBottom: '1rem',
    },
    checkmark: {
      display: 'inline-block',
      width: '60px',
      height: '60px',
      background: 'rgba(202, 108, 96, 0.2)',
      borderRadius: '50%',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      fontSize: '2rem',
      marginBottom: '1rem',
      background: 'rgba(201, 162, 75, 0.2)',
      color: '#C9A24B',
    },
    adminBookingRow: {
      background: '#15110E',
      border: '1px solid rgba(201, 162, 75, 0.18)',
      borderRadius: '8px',
      padding: '1rem',
      marginBottom: '0.75rem',
      fontSize: '0.9rem',
    },
    statusPill: {
      display: 'inline-block',
      background: 'rgba(201, 162, 75, 0.2)',
      color: '#C9A24B',
      padding: '0.25rem 0.75rem',
      borderRadius: '12px',
      fontSize: '0.75rem',
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
    },
    quantityControl: {
      display: 'flex',
      alignItems: 'center',
      gap: '1rem',
      justifyContent: 'center',
      marginBottom: '1rem',
    },
    quantityButton: {
      width: '40px',
      height: '40px',
      background: '#1C1714',
      border: '1px solid rgba(201, 162, 75, 0.18)',
      borderRadius: '6px',
      color: '#C9A24B',
      fontSize: '1.2rem',
      cursor: 'pointer',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      transition: 'all 0.2s ease',
    },
    quantityValue: {
      fontSize: '1.25rem',
      fontFamily: "'Playfair Display', serif",
      color: '#C9A24B',
      minWidth: '50px',
      textAlign: 'center',
    },
    summaryBox: {
      background: '#15110E',
      border: '1px solid rgba(201, 162, 75, 0.18)',
      borderRadius: '8px',
      padding: '1rem',
      marginBottom: '1.5rem',
      fontSize: '0.9rem',
    },
    summaryRow: {
      display: 'flex',
      justifyContent: 'space-between',
      marginBottom: '0.5rem',
      paddingBottom: '0.5rem',
      borderBottom: '1px solid rgba(201, 162, 75, 0.1)',
    },
    summaryRowLast: {
      borderBottom: 'none',
    },
    summaryLabel: {
      color: '#B8AD96',
    },
    summaryValue: {
      color: '#F1E9D8',
      fontWeight: 500,
    },
    emptyState: {
      textAlign: 'center',
      padding: '2rem 1rem',
      background: '#1C1714',
      border: '1px solid rgba(201, 162, 75, 0.18)',
      borderRadius: '8px',
      color: '#B8AD96',
    },
  };

  // Add global styles for animation
  useEffect(() => {
    if (!document.getElementById('al-capone-styles')) {
      const styleSheet = document.createElement('style');
      styleSheet.id = 'al-capone-styles';
      styleSheet.textContent = `
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=Inter:wght@400;500;600&display=swap');
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { background: #0B0908; color: #F1E9D8; font-family: 'Inter', sans-serif; }
      `;
      document.head.appendChild(styleSheet);
    }
  }, []);

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div style={styles.wordmark}>Al Capone</div>
        <div style={styles.tagline}>Notorious Nights</div>
        <div style={styles.tabBar}>
          {['menu', 'book-table', 'tickets', 'admin'].map(tab => (
            <button
              key={tab}
              style={{
                ...styles.tab,
                ...(activeTab === tab ? styles.tabActive : {}),
              }}
              onClick={() => {
                setActiveTab(tab);
                setConfirmationState(null);
              }}
            >
              {tab === 'menu' ? 'Menu' : tab === 'book-table' ? 'Book table' : tab === 'tickets' ? 'Tickets' : 'Admin'}
            </button>
          ))}
        </div>
      </div>

      <div style={styles.content}>
        {confirmationState && (
          <div style={{ textAlign: 'center' }}>
            <div style={styles.confirmationCircle}>🔖</div>
            <div style={{ ...styles.heading, marginTop: 0 }}>You're on the list</div>
            <p style={{ color: '#B8AD96', marginBottom: '1.5rem', fontSize: '0.9rem' }}>Show this code at the door</p>
            <div style={styles.confirmationCode}>{confirmationState.code}</div>
            <div style={styles.card}>
              <div style={styles.summaryRow}>
                <span style={styles.summaryLabel}>Event</span>
                <span style={styles.summaryValue}>{confirmationState.eventName}</span>
              </div>
              <div style={styles.summaryRow}>
                <span style={styles.summaryLabel}>Type</span>
                <span style={styles.summaryValue}>
                  {confirmationState.type === 'table' ? confirmationState.details.tableName : `${confirmationState.details.quantity} ticket${confirmationState.details.quantity > 1 ? 's' : ''}`}
                </span>
              </div>
              <div style={styles.summaryRow}>
                <span style={styles.summaryLabel}>Guest</span>
                <span style={styles.summaryValue}>{confirmationState.guestName}</span>
              </div>
              <div style={styles.summaryRow}>
                <span style={styles.summaryLabel}>Phone</span>
                <span style={styles.summaryValue}>{confirmationState.phone}</span>
              </div>
              <div style={{ ...styles.summaryRow, ...styles.summaryRowLast }}>
                <span style={styles.summaryLabel}>Amount paid</span>
                <span style={styles.priceTag}>{formatCurrency(confirmationState.amount)}</span>
              </div>
            </div>
            <button
              style={{ ...styles.button, ...styles.buttonSecondary, width: '100%', marginTop: '1.5rem' }}
              onClick={handleBackToEvents}
            >
              Back to events
            </button>
          </div>
        )}

        {!confirmationState && activeTab === 'menu' && (
          <div>
            <div style={styles.heading}>Menu</div>
            {Object.entries(MENU).map(([category, items]) => (
              <div key={category}>
                <div style={styles.menuCategory}>{category}</div>
                <div style={styles.card}>
                  {items.map((item, idx) => (
                    <div key={idx} style={styles.menuItem}>
                      <span style={styles.menuItemName}>{item.name}</span>
                      <span style={styles.priceTag}>{formatCurrency(item.price)}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {!confirmationState && activeTab === 'book-table' && (
          <div>
            <div style={styles.stepIndicator}>Step {tableStep} of 3</div>

            {tableStep === 1 && (
              <div>
                <div style={styles.heading}>Select an event</div>
                {EVENTS.map(event => (
                  <div
                    key={event.id}
                    style={{
                      ...styles.eventCard,
                      ...(selectedTableEvent?.id === event.id ? styles.cardSelected : {}),
                    }}
                    onClick={() => setSelectedTableEvent(event)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.25rem' }}>{event.name}</div>
                        <div style={{ fontSize: '0.85rem', color: '#B8AD96', marginBottom: '0.5rem' }}>{event.act}</div>
                        <div style={{ fontSize: '0.8rem', color: '#B8AD96' }}>{event.date} · {event.time}</div>
                      </div>
                      {selectedTableEvent?.id === event.id && <div style={{ fontSize: '1.5rem', color: '#C9A24B' }}>✓</div>}
                    </div>
                  </div>
                ))}
                <div style={styles.buttonGroup}>
                  <button
                    style={{
                      ...styles.button,
                      ...styles.buttonPrimary,
                      flex: 1,
                      ...(selectedTableEvent ? {} : styles.buttonDisabled),
                    }}
                    disabled={!selectedTableEvent}
                    onClick={() => setTableStep(2)}
                  >
                    Continue
                  </button>
                </div>
              </div>
            )}

            {tableStep === 2 && (
              <div>
                <div style={styles.heading}>Choose a table</div>
                {TABLES.map(table => (
                  <div
                    key={table.id}
                    style={{
                      ...styles.card,
                      cursor: 'pointer',
                      ...(selectedTable?.id === table.id ? styles.cardSelected : {}),
                    }}
                    onClick={() => setSelectedTable(table)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div>
                        <div style={{ fontSize: '1.05rem', fontWeight: 600, marginBottom: '0.25rem' }}>{table.name}</div>
                        <div style={{ fontSize: '0.85rem', color: '#B8AD96' }}>Up to {table.capacity} guests</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={styles.priceTag}>{formatCurrency(table.price)}</div>
                        {selectedTable?.id === table.id && <div style={{ color: '#C9A24B', marginTop: '0.25rem' }}>✓</div>}
                      </div>
                    </div>
                  </div>
                ))}
                <div style={styles.buttonGroup}>
                  <button style={{ ...styles.button, ...styles.buttonSecondary, flex: 1 }} onClick={() => setTableStep(1)}>
                    Back
                  </button>
                  <button
                    style={{
                      ...styles.button,
                      ...styles.buttonPrimary,
                      flex: 1,
                      ...(selectedTable ? {} : styles.buttonDisabled),
                    }}
                    disabled={!selectedTable}
                    onClick={() => setTableStep(3)}
                  >
                    Continue
                  </button>
                </div>
              </div>
            )}

            {tableStep === 3 && (
              <div>
                <div style={styles.heading}>Your details</div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Full name</label>
                  <input
                    style={styles.input}
                    type="text"
                    placeholder="e.g. Jane Smith"
                    value={tableFormData.name}
                    onChange={e => setTableFormData({ ...tableFormData, name: e.target.value })}
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Phone number</label>
                  <input
                    style={styles.input}
                    type="tel"
                    placeholder="e.g. +254 712 345 678"
                    value={tableFormData.phone}
                    onChange={e => setTableFormData({ ...tableFormData, phone: e.target.value })}
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Number of guests</label>
                  <input
                    style={styles.input}
                    type="number"
                    min="1"
                    max={selectedTable.capacity}
                    value={tableFormData.guests}
                    onChange={e => setTableFormData({ ...tableFormData, guests: parseInt(e.target.value) })}
                  />
                </div>

                <div style={styles.summaryBox}>
                  <div style={styles.summaryRow}>
                    <span style={styles.summaryLabel}>Event</span>
                    <span style={styles.summaryValue}>{selectedTableEvent.name}</span>
                  </div>
                  <div style={styles.summaryRow}>
                    <span style={styles.summaryLabel}>Table</span>
                    <span style={styles.summaryValue}>{selectedTable.name}</span>
                  </div>
                  <div style={{ ...styles.summaryRow, ...styles.summaryRowLast }}>
                    <span style={styles.summaryLabel}>Total</span>
                    <span style={styles.priceTag}>{formatCurrency(selectedTable.price)}</span>
                  </div>
                </div>

                <div style={styles.buttonGroup}>
                  <button style={{ ...styles.button, ...styles.buttonSecondary, flex: 1 }} onClick={() => setTableStep(2)}>
                    Back
                  </button>
                  <button
                    style={{
                      ...styles.button,
                      ...styles.buttonPrimary,
                      flex: 1,
                      ...(tableFormData.name && tableFormData.phone ? {} : styles.buttonDisabled),
                    }}
                    disabled={!tableFormData.name || !tableFormData.phone}
                    onClick={() => handlePaymentSubmit('table', selectedTable.price)}
                  >
                    Pay {formatCurrency(selectedTable.price)} with M-Pesa
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {!confirmationState && activeTab === 'tickets' && (
          <div>
            <div style={styles.stepIndicator}>Step {ticketsStep} of 2</div>

            {ticketsStep === 1 && (
              <div>
                <div style={styles.heading}>Select an event</div>
                {EVENTS.map(event => (
                  <div
                    key={event.id}
                    style={{
                      ...styles.eventCard,
                      ...(selectedTicketEvent?.id === event.id ? styles.cardSelected : {}),
                    }}
                    onClick={() => setSelectedTicketEvent(event)}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: '1.1rem', fontWeight: 600, marginBottom: '0.25rem' }}>{event.name}</div>
                        <div style={{ fontSize: '0.85rem', color: '#B8AD96', marginBottom: '0.5rem' }}>{event.act}</div>
                        <div style={{ fontSize: '0.8rem', color: '#B8AD96' }}>{event.date} · {event.time}</div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={styles.priceTag}>{formatCurrency(event.ticketPrice)}</div>
                        {selectedTicketEvent?.id === event.id && <div style={{ color: '#C9A24B', marginTop: '0.25rem' }}>✓</div>}
                      </div>
                    </div>
                  </div>
                ))}

                {selectedTicketEvent && (
                  <div>
                    <div style={styles.secondaryHeading}>How many tickets?</div>
                    <div style={styles.quantityControl}>
                      <button
                        style={styles.quantityButton}
                        onClick={() => setTicketQuantity(Math.max(1, ticketQuantity - 1))}
                      >
                        −
                      </button>
                      <div style={styles.quantityValue}>{ticketQuantity}</div>
                      <button
                        style={styles.quantityButton}
                        onClick={() => setTicketQuantity(ticketQuantity + 1)}
                      >
                        +
                      </button>
                    </div>
                    <div style={{ textAlign: 'center', marginBottom: '1.5rem', fontSize: '1rem', color: '#C9A24B', fontFamily: "'Playfair Display', serif" }}>
                      Total: {formatCurrency(selectedTicketEvent.ticketPrice * ticketQuantity)}
                    </div>
                  </div>
                )}

                <div style={styles.buttonGroup}>
                  <button
                    style={{
                      ...styles.button,
                      ...styles.buttonPrimary,
                      flex: 1,
                      ...(selectedTicketEvent ? {} : styles.buttonDisabled),
                    }}
                    disabled={!selectedTicketEvent}
                    onClick={() => setTicketsStep(2)}
                  >
                    Continue
                  </button>
                </div>
              </div>
            )}

            {ticketsStep === 2 && (
              <div>
                <div style={styles.heading}>Your details</div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Full name</label>
                  <input
                    style={styles.input}
                    type="text"
                    placeholder="e.g. Jane Smith"
                    value={ticketsFormData.name}
                    onChange={e => setTicketsFormData({ ...ticketsFormData, name: e.target.value })}
                  />
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Phone number</label>
                  <input
                    style={styles.input}
                    type="tel"
                    placeholder="e.g. +254 712 345 678"
                    value={ticketsFormData.phone}
                    onChange={e => setTicketsFormData({ ...ticketsFormData, phone: e.target.value })}
                  />
                </div>

                <div style={styles.summaryBox}>
                  <div style={styles.summaryRow}>
                    <span style={styles.summaryLabel}>Event</span>
                    <span style={styles.summaryValue}>{selectedTicketEvent.name}</span>
                  </div>
                  <div style={styles.summaryRow}>
                    <span style={styles.summaryLabel}>Tickets</span>
                    <span style={styles.summaryValue}>{ticketQuantity}</span>
                  </div>
                  <div style={{ ...styles.summaryRow, ...styles.summaryRowLast }}>
                    <span style={styles.summaryLabel}>Total</span>
                    <span style={styles.priceTag}>{formatCurrency(selectedTicketEvent.ticketPrice * ticketQuantity)}</span>
                  </div>
                </div>

                <div style={styles.buttonGroup}>
                  <button style={{ ...styles.button, ...styles.buttonSecondary, flex: 1 }} onClick={() => setTicketsStep(1)}>
                    Back
                  </button>
                  <button
                    style={{
                      ...styles.button,
                      ...styles.buttonPrimary,
                      flex: 1,
                      ...(ticketsFormData.name && ticketsFormData.phone ? {} : styles.buttonDisabled),
                    }}
                    disabled={!ticketsFormData.name || !ticketsFormData.phone}
                    onClick={() => handlePaymentSubmit('ticket', selectedTicketEvent.ticketPrice * ticketQuantity)}
                  >
                    Pay {formatCurrency(selectedTicketEvent.ticketPrice * ticketQuantity)} with M-Pesa
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {!confirmationState && activeTab === 'admin' && (
          <div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem' }}>
              <div style={styles.heading}>Owner dashboard</div>
              <button
                style={{ background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer', color: '#C9A24B' }}
                onClick={() => setBookings(loadBookings())}
              >
                🔄
              </button>
            </div>

            <div style={{ display: 'flex', gap: '0.75rem', marginBottom: '1.5rem', flexWrap: 'wrap' }}>
              <div style={styles.statCard}>
                <div style={styles.statLabel}>Total revenue</div>
                <div style={styles.statValue}>{formatCurrency(totalRevenue)}</div>
              </div>
              <div style={styles.statCard}>
                <div style={styles.statLabel}>Tables booked</div>
                <div style={styles.statValue}>{tablesBooked}</div>
              </div>
              <div style={styles.statCard}>
                <div style={styles.statLabel}>Tickets sold</div>
                <div style={styles.statValue}>{ticketsSold}</div>
              </div>
            </div>

            <div style={{ ...styles.card, background: 'rgba(201, 162, 75, 0.1)', border: '2px solid rgba(201, 162, 75, 0.3)', marginBottom: '1.5rem' }}>
              <div style={{ color: '#B8AD96', fontSize: '0.85rem', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Your revenue share ({REVENUE_SHARE_PERCENTAGE}% — adjustable)
              </div>
              <div style={{ fontSize: '2rem', color: '#C9A24B', fontFamily: "'Playfair Display', serif", fontWeight: 700 }}>
                {formatCurrency(ownerShare)}
              </div>
            </div>

            <div style={styles.secondaryHeading}>Recent bookings</div>
            {bookings.length === 0 ? (
              <div style={styles.emptyState}>
                No bookings yet. Try booking a table or ticket above — it will show up here in real time.
              </div>
            ) : (
              bookings.map((booking, idx) => (
                <div key={idx} style={styles.adminBookingRow}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
                    <div>
                      <div style={{ fontWeight: 600, color: '#F1E9D8' }}>{booking.guestName}</div>
                      <div style={{ fontSize: '0.85rem', color: '#B8AD96' }}>
                        {booking.type === 'table' ? booking.details.tableName : `${booking.details.quantity} ticket${booking.details.quantity > 1 ? 's' : ''}`}
                      </div>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <div style={styles.priceTag}>{formatCurrency(booking.amount)}</div>
                      <div style={{ fontSize: '0.8rem', color: '#B8AD96' }}>Code: {booking.code}</div>
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem' }}>
                    <div style={{ color: '#B8AD96' }}>{booking.eventName}</div>
                    <span style={styles.statusPill}>{booking.status}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {paymentFlow && (
          <div style={styles.paymentModal}>
            {paymentStage === 'phone' && (
              <div>
                <div style={{ fontSize: '2rem', marginBottom: '1rem' }}>🟢</div>
                <div style={{ fontSize: '0.85rem', color: '#B8AD96', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '1rem' }}>
                  M-Pesa payment
                </div>
                <div style={{ ...styles.priceTag, fontSize: '2rem', marginBottom: '1.5rem' }}>
                  {formatCurrency(paymentFlow.amount)}
                </div>
                <div style={styles.formGroup}>
                  <label style={styles.label}>Phone number</label>
                  <input
                    style={styles.input}
                    type="tel"
                    placeholder="254 712 345 678"
                    value={paymentPhone}
                    onChange={e => setPaymentPhone(e.target.value)}
                    autoFocus
                  />
                </div>
                <button
                  style={{
                    ...styles.button,
                    ...styles.buttonPrimary,
                    width: '100%',
                    ...(paymentPhone ? {} : styles.buttonDisabled),
                  }}
                  disabled={!paymentPhone}
                  onClick={handlePaymentRequest}
                >
                  Send payment request
                </button>
                <p style={{ fontSize: '0.75rem', color: '#B8AD96', marginTop: '1rem', fontStyle: 'italic' }}>
                  This is a simulated payment flow for demo purposes. No real charge is made.
                </p>
              </div>
            )}

            {paymentStage === 'stk-push' && (
              <div>
                <div style={styles.spinner} />
                <div style={{ marginBottom: '1rem' }}>STK push sent</div>
                <p style={{ fontSize: '0.9rem', color: '#B8AD96' }}>
                  Check your phone +{paymentPhone} and enter your M-Pesa PIN
                </p>
              </div>
            )}

            {paymentStage === 'confirming' && (
              <div>
                <div style={styles.spinner} />
                <div>Confirming payment...</div>
              </div>
            )}

            {paymentStage === 'success' && (
              <div>
                <div style={styles.checkmark}>✓</div>
                <div style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>Payment received</div>
                <p style={{ fontSize: '0.9rem', color: '#B8AD96' }}>Generating your confirmation...</p>
              </div>
            )}
          </div>
        )}
      </div>

      <div style={styles.footer}>
        Concept prototype · not affiliated with or endorsed by Al Capone Lounge
      </div>
    </div>
  );
}
