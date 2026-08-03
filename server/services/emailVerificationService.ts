import crypto from 'crypto';

interface CodeRecord {
  userId: string;
  email: string;
  codeHash: string;
  expiresAt: number;
  attempts: number;
  createdAt: number;
}

// In-memory store for verification codes (keyed by userId)
const verificationCodesMap = new Map<string, CodeRecord>();

/**
 * Generates a 6-digit verification OTP and sends it via Brevo API or SMTP
 */
export async function sendVerificationCode(userId: string, email: string): Promise<{ success: boolean; message: string; devCode?: string }> {
  if (!userId || !email) {
    throw new Error('L\'identifiant utilisateur et l\'adresse email sont requis.');
  }

  const cleanEmail = email.trim().toLowerCase();

  // 1. Generate random 6-digit code
  const code = Math.floor(100000 + Math.random() * 900000).toString();

  // 2. Hash code with SHA-256
  const codeHash = crypto.createHash('sha256').update(code).digest('hex');

  // 3. Expiration: 10 minutes from now
  const expiresAt = Date.now() + 10 * 60 * 1000;

  // 4. Store in memory map
  verificationCodesMap.set(userId, {
    userId,
    email: cleanEmail,
    codeHash,
    expiresAt,
    attempts: 0,
    createdAt: Date.now(),
  });

  // 5. Send Email via Brevo API or SMTP
  const brevoApiKey = process.env.BREVO_API_KEY;
  const smtpHost = process.env.SMTP_HOST;

  if (brevoApiKey) {
    console.log(`[Brevo API] Sending OTP verification code to ${cleanEmail}...`);
    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'content-type': 'application/json',
        'api-key': brevoApiKey,
      },
      body: JSON.stringify({
        sender: {
          name: 'CaissePro',
          email: process.env.BREVO_SENDER_EMAIL || 'sem.globalorderpoint@gmail.com',
        },
        to: [{ email: cleanEmail }],
        subject: 'Votre code de vérification CaissePro',
        htmlContent: `
          <div style="font-family: Arial, sans-serif; padding: 24px; background-color: #F5F5F0; color: #1A1A19;">
            <div style="max-width: 480px; margin: 0 auto; background: #FFFFFF; padding: 36px; border-radius: 32px; border: 1px solid #E6E6E6; text-align: center;">
              <h1 style="color: #5A5A40; margin-bottom: 8px; font-size: 24px; font-weight: bold;">CaissePro</h1>
              <p style="font-size: 13px; color: #8E9299; margin-bottom: 24px; text-transform: uppercase; letter-spacing: 1px; font-weight: bold;">Vérification de sécurité</p>
              
              <p style="font-size: 14px; color: #1A1A19; margin-bottom: 16px;">
                Voici votre code de vérification à 6 chiffres pour valider votre compte :
              </p>
              
              <div style="background-color: #F8F8F6; border: 1px solid #E6E6E6; border-radius: 20px; padding: 20px; margin: 24px 0; font-size: 36px; font-weight: 800; letter-spacing: 10px; color: #1A1A19;">
                ${code}
              </div>
              
              <p style="font-size: 12px; color: #8E9299; margin-top: 20px; line-height: 1.5;">
                Ce code est valable pendant <strong>10 minutes</strong>.<br>
                Si vous n'avez pas demandé ce code, vous pouvez ignorer cet email.
              </p>
            </div>
          </div>
        `,
      }),
    });

    if (!response.ok) {
      const errorBody = await response.text();
      console.error('[Brevo Error]', errorBody);
      
      // If Brevo SMTP account is not activated yet by Brevo support, provide devCode fallback so user isn't locked out
      if (errorBody.includes('not yet activated') || errorBody.includes('permission_denied')) {
        console.log(`\n==============================================`);
        console.log(`[BREVO PENDING ACTIVATION] Code OTP pour ${cleanEmail} (${userId}): ${code}`);
        console.log(`==============================================\n`);
        return {
          success: true,
          message: 'Compte Brevo en attente d\'activation par leur support.',
          devCode: code
        };
      }

      throw new Error(`Échec de l'envoi de l'email via Brevo: ${errorBody}`);
    }
  } else if (smtpHost && process.env.SMTP_USER && process.env.SMTP_PASS) {
    console.log(`[SMTP] Sending OTP verification code via SMTP to ${cleanEmail}...`);
    const nodemailer = await import('nodemailer');
    const transporter = nodemailer.createTransport({
      host: smtpHost,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
      tls: { rejectUnauthorized: false }
    });

    await transporter.sendMail({
      from: `"CaissePro" <${process.env.SMTP_FROM || process.env.SMTP_USER}>`,
      to: cleanEmail,
      subject: 'Votre code de vérification CaissePro',
      html: `
        <div style="font-family: Arial, sans-serif; padding: 24px; background-color: #F5F5F0; color: #1A1A19;">
          <div style="max-width: 480px; margin: 0 auto; background: #FFFFFF; padding: 36px; border-radius: 32px; border: 1px solid #E6E6E6; text-align: center;">
            <h1 style="color: #5A5A40; margin-bottom: 8px; font-size: 24px; font-weight: bold;">CaissePro</h1>
            <p style="font-size: 13px; color: #8E9299; margin-bottom: 24px; text-transform: uppercase; letter-spacing: 1px; font-weight: bold;">Vérification de sécurité</p>
            
            <p style="font-size: 14px; color: #1A1A19; margin-bottom: 16px;">
              Voici votre code de vérification à 6 chiffres pour valider votre compte :
            </p>
            
            <div style="background-color: #F8F8F6; border: 1px solid #E6E6E6; border-radius: 20px; padding: 20px; margin: 24px 0; font-size: 36px; font-weight: 800; letter-spacing: 10px; color: #1A1A19;">
              ${code}
            </div>
            
            <p style="font-size: 12px; color: #8E9299; margin-top: 20px; line-height: 1.5;">
              Ce code est valable pendant <strong>10 minutes</strong>.<br>
              Si vous n'avez pas demandé ce code, vous pouvez ignorer cet email.
            </p>
          </div>
        </div>
      `,
    });
  } else {
    console.log(`\n==============================================`);
    console.log(`[DEV OTP CODE] Code pour ${cleanEmail} (${userId}): ${code}`);
    console.log(`==============================================\n`);
    return {
      success: true,
      message: 'Code de vérification généré (clés email non configurées dans .env).',
      devCode: code
    };
  }

  return { success: true, message: 'Code de vérification envoyé par e-mail avec succès.' };
}

/**
 * Verifies a 6-digit verification OTP
 */
export async function verifyCode(userId: string, code: string): Promise<{ success: boolean; message: string }> {
  if (!userId || !code) {
    throw new Error('L\'identifiant utilisateur et le code de vérification sont requis.');
  }

  const record = verificationCodesMap.get(userId);

  if (!record) {
    throw new Error('Aucun code de vérification trouvé ou le code a déjà expiré.');
  }

  // 1. Check max attempts
  if (record.attempts >= 5) {
    verificationCodesMap.delete(userId);
    throw new Error('Nombre maximal de tentatives (5) atteint. Veuillez demander un nouveau code.');
  }

  // 2. Check expiration (10 min)
  if (record.expiresAt < Date.now()) {
    verificationCodesMap.delete(userId);
    throw new Error('Le code de vérification a expiré (10 min). Veuillez en demander un nouveau.');
  }

  // 3. Hash input code and compare
  const inputHash = crypto.createHash('sha256').update(code.trim()).digest('hex');

  if (inputHash !== record.codeHash) {
    record.attempts += 1;
    const remaining = 5 - record.attempts;
    throw new Error(`Code incorrect. Tentative ${record.attempts}/5 (Reste ${remaining} essai${remaining > 1 ? 's' : ''}).`);
  }

  // 4. Code is valid! Delete verification record
  verificationCodesMap.delete(userId);

  return { success: true, message: 'Code de vérification validé avec succès.' };
}
