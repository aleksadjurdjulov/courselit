import { formattedLocaleDate } from "@ui-lib/utils";

// Future Fizio certificate, laid out to match the A4 landscape design
// (FFSertifikat.pdf). All measurements are in points so the screen preview
// and the printed/PDF output line up with the original artwork.
const FUTURE_FIZIO_MARK = "/future-fizio-mark.svg";

export default function DefaultCertificate({
    certificate,
}: {
    certificate: Record<string, any>;
}) {
    const logoSrc =
        (certificate?.logo?.file as string | undefined) || FUTURE_FIZIO_MARK;
    const signatureSrc = certificate?.signatureImage?.file as
        | string
        | undefined;
    const createdAt = (certificate?.createdAt as string | undefined) || "Date";

    return (
        <div className="print-root">
            <div className="certificate-container">
                <div className="certificate-card">
                    <div className="logo">
                        <img src={logoSrc} alt="Logo" />
                    </div>

                    <h1 className="title">
                        {certificate?.title || "Congratulations"}
                    </h1>
                    <div className="divider" />

                    <div className="content">
                        {certificate?.subtitle ? (
                            <p className="subtitle">{certificate.subtitle}</p>
                        ) : null}
                        <h2 className="recipient-name">
                            {certificate?.userName || "Student Name"}
                        </h2>
                        {certificate?.description ? (
                            <p className="description">
                                {certificate.description}
                            </p>
                        ) : null}
                        <h3 className="course-title">
                            {certificate?.productTitle || "Certified Course"}
                        </h3>
                    </div>

                    <div className="footer-block signature-section">
                        {signatureSrc ? (
                            <div className="signature-image">
                                <img src={signatureSrc} alt="Signature" />
                            </div>
                        ) : null}
                        <div className="footer-line" />
                        <p className="footer-label">
                            {certificate?.signatureName || "Instructor"}
                        </p>
                        {certificate?.signatureDesignation ? (
                            <p className="footer-value">
                                {certificate.signatureDesignation}
                            </p>
                        ) : null}
                    </div>

                    <div className="footer-block date-section">
                        <div className="footer-line" />
                        <p className="footer-label">Date of Completion</p>
                        <p className="footer-value">
                            {formattedLocaleDate(+createdAt, "long")}
                        </p>
                    </div>

                    <p className="certificate-id">
                        ID: {certificate?.certificateId || "N/A"}
                    </p>
                </div>

                <style>{`
      @import url("https://api.fontshare.com/v2/css?f[]=satoshi@900&display=swap");
      @import url("https://fonts.googleapis.com/css2?family=Manrope:wght@400&display=swap");

      * {
        box-sizing: border-box;
        margin: 0;
        padding: 0;
      }

      :root { -webkit-print-color-adjust: exact; print-color-adjust: exact; }

      .print-root {
        --ff-teal: #00afa3;
        --ff-ink: #22262d;
        --ff-paper: #f7f4f0;
        min-height: 100vh;
        background: #e7e3de; /* screen preview background */
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 1rem;
        font-family: Manrope, Arial, Helvetica, sans-serif;
        color: var(--ff-ink);
      }

      /* A4 landscape: 841.89pt x 595.28pt */
      .certificate-container {
        width: 841.89pt;
        height: 595.28pt;
        flex-shrink: 0;
        margin: 0 auto;
        background: var(--ff-teal);
        position: relative;
        overflow: hidden;
        page-break-inside: avoid;
        break-inside: avoid;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
        box-shadow: 0 10px 30px rgba(0,0,0,0.15);
      }

      .certificate-card {
        position: absolute;
        top: 22.5pt;
        left: 22.45pt;
        width: 796.9pt;
        height: 549.35pt;
        background: var(--ff-paper);
        border-radius: 37pt 0 37pt 0;
        text-align: center;
      }

      .logo {
        position: absolute;
        top: 40.7pt;
        left: 0;
        right: 0;
        height: 80.5pt;
        display: flex;
        align-items: center;
        justify-content: center;
      }

      .logo img {
        max-height: 80.5pt;
        max-width: 240pt;
        image-rendering: auto;
      }

      .title {
        position: absolute;
        top: 145.8pt;
        left: 40pt;
        right: 40pt;
        font-family: Satoshi, Arial, Helvetica, sans-serif;
        font-weight: 900;
        font-size: 40pt;
        line-height: 55.4pt;
        letter-spacing: 0;
        white-space: nowrap;
        color: var(--ff-ink);
      }

      .divider {
        position: absolute;
        top: 217.6pt;
        left: 50%;
        width: 157.7pt;
        height: 2.15pt;
        transform: translateX(-50%);
        background: var(--ff-teal);
      }

      .content {
        position: absolute;
        top: 240.9pt;
        left: 80pt;
        right: 80pt;
      }

      .subtitle,
      .description {
        font-size: 14pt;
        line-height: 18.5pt;
        font-weight: 400;
      }

      .recipient-name,
      .course-title {
        font-family: Satoshi, Arial, Helvetica, sans-serif;
        font-weight: 900;
        color: var(--ff-ink);
      }

      .recipient-name {
        font-size: 32.5pt;
        line-height: 45.7pt;
        margin-bottom: 21.8pt;
      }

      .course-title {
        font-size: 27pt;
        line-height: 37.4pt;
        margin-top: 3.4pt;
      }

      .footer-block {
        position: absolute;
        top: 469.5pt;
        width: 157.7pt;
      }

      .signature-section { left: 97.55pt; }
      .date-section { left: 553pt; }

      .footer-line {
        height: 1.55pt;
        background: var(--ff-ink);
        margin-bottom: 2pt;
      }

      .signature-image {
        position: absolute;
        bottom: 100%;
        left: 0;
        right: 0;
        margin-bottom: 6pt;
      }

      .signature-image img {
        max-width: 140pt;
        max-height: 50pt;
        image-rendering: auto;
        display: block;
        margin: 0 auto;
      }

      .footer-label {
        font-size: 10pt;
        line-height: 13.2pt;
      }

      .footer-value {
        font-size: 9pt;
        line-height: 11.9pt;
        margin-top: -1.3pt;
      }

      .certificate-id {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 14pt;
        font-size: 6.5pt;
        color: #8a8d91;
      }

      @media print {
        html, body { height: auto; }
        body { margin: 0; padding: 0; background: white !important; }
        .print-root { background: transparent; padding: 0; display: block; min-height: 0; }
        .certificate-container { margin: 0; box-shadow: none; }
        @page { size: A4 landscape; margin: 0; }
      }
            `}</style>
            </div>
        </div>
    );
}
