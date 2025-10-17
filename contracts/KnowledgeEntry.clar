(define-constant ERR-NOT-AUTHORIZED u100)
(define-constant ERR-INVALID-HASH u101)
(define-constant ERR-INVALID-TITLE u102)
(define-constant ERR-INVALID-CATEGORY u103)
(define-constant ERR-INVALID-DESCRIPTION u104)
(define-constant ERR-INVALID-EVIDENCE u105)
(define-constant ERR-INVALID-NGO-ID u106)
(define-constant ERR-ENTRY-ALREADY-EXISTS u107)
(define-constant ERR-ENTRY-NOT-FOUND u108)
(define-constant ERR-INVALID-TIMESTAMP u109)
(define-constant ERR-AUTHORITY-NOT-VERIFIED u110)
(define-constant ERR-INVALID-VERSION u111)
(define-constant ERR-INVALID-STATUS u112)
(define-constant ERR-MAX-ENTRIES-EXCEEDED u113)
(define-constant ERR-INVALID-CITATION-COUNT u114)
(define-constant ERR-INVALID-EVIDENCE-COUNT u115)
(define-constant ERR-INVALID-URL-LENGTH u116)
(define-constant ERR-INVALID-UPDATE u117)
(define-constant ERR-INVALID-PRINCIPAL u118)
(define-constant ERR-INVALID-BLOCK-HEIGHT u119)
(define-constant ERR-INVALID-PARAM u120)

(define-data-var next-entry-id uint u0)
(define-data-var max-entries uint u10000)
(define-data-var submission-fee uint u500)
(define-data-var authority-contract (optional principal) none)

(define-map entries
  uint
  {
    hash: (buff 32),
    title: (string-ascii 100),
    category: uint,
    description: (string-utf8 5000),
    evidence: (list 10 (string-ascii 200)),
    submitter: principal,
    timestamp: uint,
    version: uint,
    citation-count: uint,
    status: (string-ascii 20)
  }
)

(define-map entries-by-hash
  (buff 32)
  uint)

(define-map entry-versions
  uint
  {
    prev-version: (optional uint),
    update-timestamp: uint,
    updater: principal
  }
)

(define-read-only (get-entry (id uint))
  (map-get? entries id)
)

(define-read-only (get-entry-version (id uint))
  (map-get? entry-versions id)
)

(define-read-only (is-entry-registered (hash (buff 32)))
  (is-some (map-get? entries-by-hash hash))
)

(define-private (validate-hash (hash (buff 32)))
  (if (is-eq (len hash) u32)
      (ok true)
      (err ERR-INVALID-HASH))
)

(define-private (validate-title (title (string-ascii 100)))
  (if (and (> (len title) u0) (<= (len title) u100))
      (ok true)
      (err ERR-INVALID-TITLE))
)

(define-private (validate-category (category uint))
  (if (< category u100)
      (ok true)
      (err ERR-INVALID-CATEGORY))
)

(define-private (validate-description (desc (string-utf8 5000)))
  (if (<= (len desc) u5000)
      (ok true)
      (err ERR-INVALID-DESCRIPTION))
)

(define-private (validate-evidence (evidence (list 10 (string-ascii 200))))
  (if (<= (len evidence) u10)
      (fold validate-url evidence (ok true))
      (err ERR-INVALID-EVIDENCE-COUNT))
)

(define-private (validate-url (url (string-ascii 200)) (acc (response bool uint)))
  (match acc
    ok-val (if (<= (len url) u200)
               (ok true)
               (err ERR-INVALID-URL-LENGTH))
    err-val (err err-val))
)

(define-private (validate-ngo-id (ngo principal))
  (if (not (is-eq ngo tx-sender))
      (ok true)
      (err ERR-INVALID-NGO-ID))
)

(define-private (validate-version (version uint))
  (if (> version u0)
      (ok true)
      (err ERR-INVALID-VERSION))
)

(define-private (validate-status (status (string-ascii 20)))
  (if (or (is-eq status "active") (is-eq status "deprecated") (is-eq status "archived"))
      (ok true)
      (err ERR-INVALID-STATUS))
)

(define-private (validate-timestamp (ts uint))
  (if (>= ts block-height)
      (ok true)
      (err ERR-INVALID-TIMESTAMP))
)

(define-private (validate-principal (p principal))
  (if (not (is-eq p 'SP000000000000000000002Q6VF78))
      (ok true)
      (err ERR-INVALID-PRINCIPAL))
)

(define-public (set-authority-contract (contract-principal principal))
  (begin
    (try! (validate-principal contract-principal))
    (asserts! (is-none (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set authority-contract (some contract-principal))
    (ok true)
  )
)

(define-public (set-max-entries (new-max uint))
  (begin
    (asserts! (> new-max u0) (err ERR-INVALID-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set max-entries new-max)
    (ok true)
  )
)

(define-public (set-submission-fee (new-fee uint))
  (begin
    (asserts! (>= new-fee u0) (err ERR-INVALID-PARAM))
    (asserts! (is-some (var-get authority-contract)) (err ERR-AUTHORITY-NOT-VERIFIED))
    (var-set submission-fee new-fee)
    (ok true)
  )
)

(define-public (submit-entry
  (hash (buff 32))
  (title (string-ascii 100))
  (category uint)
  (description (string-utf8 5000))
  (evidence (list 10 (string-ascii 200)))
  (ngo-id principal)
)
  (let (
        (next-id (var-get next-entry-id))
        (current-max (var-get max-entries))
        (authority (var-get authority-contract))
      )
    (asserts! (< next-id current-max) (err ERR-MAX-ENTRIES-EXCEEDED))
    (try! (validate-hash hash))
    (try! (validate-title title))
    (try! (validate-category category))
    (try! (validate-description description))
    (try! (validate-evidence evidence))
    (try! (validate-ngo-id ngo-id))
    (asserts! (is-none (map-get? entries-by-hash hash)) (err ERR-ENTRY-ALREADY-EXISTS))
    (let ((authority-recipient (unwrap! authority (err ERR-AUTHORITY-NOT-VERIFIED))))
      (try! (stx-transfer? (var-get submission-fee) tx-sender authority-recipient))
    )
    (map-set entries next-id
      {
        hash: hash,
        title: title,
        category: category,
        description: description,
        evidence: evidence,
        submitter: tx-sender,
        timestamp: block-height,
        version: u1,
        citation-count: u0,
        status: "active"
      }
    )
    (map-set entries-by-hash hash next-id)
    (var-set next-entry-id (+ next-id u1))
    (print { event: "entry-submitted", id: next-id })
    (ok next-id)
  )
)

(define-public (update-entry
  (entry-id uint)
  (new-hash (buff 32))
  (new-title (string-ascii 100))
  (new-description (string-utf8 5000))
  (new-evidence (list 10 (string-ascii 200)))
)
  (let ((entry (map-get? entries entry-id)))
    (match entry
      e
        (begin
          (asserts! (is-eq (get submitter e) tx-sender) (err ERR-NOT-AUTHORIZED))
          (try! (validate-hash new-hash))
          (try! (validate-title new-title))
          (try! (validate-description new-description))
          (try! (validate-evidence new-evidence))
          (let ((old-hash (get hash e)))
            (if (is-eq old-hash new-hash)
                (ok true)
                (begin
                  (map-delete entries-by-hash old-hash)
                  (map-set entries-by-hash new-hash entry-id)
                  (ok true)
                )
            )
          )
          (map-set entries entry-id
            {
              hash: new-hash,
              title: new-title,
              category: (get category e),
              description: new-description,
              evidence: new-evidence,
              submitter: (get submitter e),
              timestamp: block-height,
              version: (+ (get version e) u1),
              citation-count: (get citation-count e),
              status: (get status e)
            }
          )
          (map-set entry-versions entry-id
            {
              prev-version: (some (get version e)),
              update-timestamp: block-height,
              updater: tx-sender
            }
          )
          (print { event: "entry-updated", id: entry-id })
          (ok true)
        )
      (err ERR-ENTRY-NOT-FOUND)
    )
  )
)

(define-public (increment-citation (entry-id uint))
  (let ((entry (map-get? entries entry-id)))
    (match entry
      e
        (begin
          (map-set entries entry-id
            (merge e { citation-count: (+ (get citation-count e) u1) })
          )
          (ok true)
        )
      (err ERR-ENTRY-NOT-FOUND)
    )
  )
)

(define-public (change-status (entry-id uint) (new-status (string-ascii 20)))
  (let ((entry (map-get? entries entry-id)))
    (match entry
      e
        (begin
          (asserts! (is-eq (get submitter e) tx-sender) (err ERR-NOT-AUTHORIZED))
          (try! (validate-status new-status))
          (map-set entries entry-id
            (merge e { status: new-status })
          )
          (ok true)
        )
      (err ERR-ENTRY-NOT-FOUND)
    )
  )
)

(define-read-only (get-entry-details (entry-id uint))
  (match (get-entry entry-id)
    e e
    none
  )
)

(define-read-only (verify-hash (entry-id uint) (provided-hash (buff 32)))
  (match (get-entry entry-id)
    e (is-eq (get hash e) provided-hash)
    false
  )
)

(define-read-only (get-entry-count)
  (ok (var-get next-entry-id))
)

(define-read-only (check-entry-existence (hash (buff 32)))
  (ok (is-entry-registered hash))
)