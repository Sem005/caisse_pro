import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import LanguageDetector from 'i18next-browser-languagedetector';

const resources = {
  fr: {
    translation: {
      nav: {
        dashboard: 'Tableau de bord',
        pos: 'Caisse',
        inventory: 'Inventaire',
        sales: 'Historique',
        credits: 'Crédits',
        expenses: 'Charges & Salaires',
        subscription: 'Abonnement',
        settings: 'Paramètres',
        logout: 'Déconnexion'
      },
      dashboard: {
        title: 'Tableau de bord',
        welcome: 'Content de vous revoir',
        estate: 'Voici l\'état de votre commerce',
        share_report: 'Partager le rapport',
        report_copied: 'Rapport copié ! Vous pouvez maintenant le coller sur WhatsApp.',
        stats: {
          revenue: 'Ventes du jour',
          sales_count: 'Nombre de ventes',
          low_stock: 'Alertes stock',
          credits: 'Crédits en cours',
          critical: 'Critique',
          to_follow: 'À suivre'
        },
        week_abbrev: 'Sem.',
        report_template: '*Rapport Journalier - {{orgName}}*\n📅 Date: {{date}}\n💰 CA: {{revenue}}\n🛒 Ventes: {{sales}}\n⚠️ Alertes Stock: {{stock}}\n\n_Généré via Caisse Pro_',
        sales_analytics: 'Analytique des Ventes',
        time_evolution: 'ÉVOLUTION TEMPORELLE',
        week: 'SEMAINE',
        month: 'MOIS',
        recent_sales: 'Ventes',
        last_24h: 'Dernières 24h',
        view_all: 'VOIR TOUT L\'HISTORIQUE',
        no_recent_activity: 'Aucune activité',
        sales_will_appear: 'Les ventes s\'afficheront ici',
        low_stock_alerts: 'Alerte de Stock Bas',
        items_to_restock: 'Articles à restocker',
        critical_products: 'produits critiques',
        all_indicators_green: 'Tous les voyants sont au vert',
        stock_optimal: 'Votre stock est optimal actuellement',
        restricted_access: 'Accès restreint',
        no_permission: 'Vous n\'avez pas l\'autorisation de consulter les rapports et statistiques de performance.'
      },
      pos: {
        catalog: 'Catalogue',
        search_placeholder: 'Rechercher un produit ou scanner...',
        categories: 'Catégories',
        all_categories: 'Tout les produits',
        cart: 'Panier',
        empty_cart: 'Panier Vide',
        scan_to_start: 'Scannez un article ou sélectionnez-le dans le catalogue',
        subtotal: 'Sous-total',
        discount: 'Remise',
        total: 'Total à payer',
        checkout: 'Réaliser l\'encaissement',
        checkout_confirm: 'Confirmer l\'encaissement ?',
        clear_cart: 'Vider',
        clear_cart_confirm: 'Voulez-vous vraiment vider le panier ?',
        payment_method: 'Options de paiement',
        cash: 'Espèces',
        mobile_money: 'Mobile Money',
        card: 'Carte',
        credit: 'Crédit',
        complete_sale: 'Confirmer la vente',
        sale_success: 'Vente enregistrée avec succès !',
        customer_name: 'Nom du client',
        customer_optional: 'Nom du client (facultatif)...',
        customer_required: 'Nom du client (obligatoire)...',
        customer_name_required_for_credit: 'Veuillez saisir le nom du client pour une vente à crédit.',
        amount_received: 'Montant reçu',
        change_to_return: 'Monnaie à rendre',
        insufficient_fund: 'Fonds insuffisants',
        insufficient_stock: 'Stock insuffisant !',
        out_of_stock: 'Produit en rupture de stock !',
        out_of_stock_abbrev: 'Rupture',
        barcode_not_found: 'Produit avec code "{{barcode}}" non trouvé.',
        email_not_verified: '🔒 Action Interdite : Votre e-mail n\'est pas vérifié. \n\nVeuillez cliquer sur le lien envoyé à votre adresse e-mail pour activer les encaissements.',
        low_stock_title: 'Stock Faible !',
        low_stock_message: 'Le stock de "{{name}}" est presque épuisé ({{stock}} restants).',
        new_sale_title: 'Nouvelle Vente',
        new_sale_message: 'Une vente de {{total}} a été réalisée par {{cashier}}.',
        direct_sale: 'Vente directe',
        scan: 'Scanner',
        units: 'U',
        quantity: 'Qté',
        total_items: 'Nombre d\'articles',
        receipt: 'Ticket de caisse',
        print: 'Imprimer',
        finish: 'Terminer',
        ref: 'Ref',
        on_order: 'Sur commande',
        secure_transaction: 'Transaction sécurisée',
        net_to_receive: 'Net à percevoir',
        total_sum: 'Somme totale'
      },
      inventory: {
        title: 'Inventaire',
        add_product: 'Ajouter un produit',
        new_product: 'Nouveau Produit',
        edit_product: 'Modifier le Produit',
        manage_categories: 'Gérer les catégories',
        create_first_category: 'Créez votre première catégorie ci-dessus',
        no_products_to_export: 'Aucun produit à exporter',
        export_success: 'Inventaire exporté avec succès',
        subtitle: 'Gérez vos produits, stocks et catégories',
        categories: 'Catégories',
        timeline: {
          direct_traceability: 'Traçabilité Directe',
          title: 'Actions et Historique',
          subtitle: 'Flux d\'activité de vos stocks mis à jour en temps réel lors de vos opérations.',
          reset_confirm: 'Voulez-vous supprimer tout l\'historique local de vos actions d\'inventaire ?',
          reset_success: 'Historique d\'activité réinitialisé.',
          reset_tooltip: 'Réinitialiser l\'historique local',
          no_actions: 'Aucune action enregistrée',
          no_actions_desc: 'Créez des produits, ajustez les stocks ou effectuez des ventes et des crédits pour voir l\'historique se constituer automatiquement sans donnée fictive.',
          by_user: 'Par',
          at_time: 'à',
          on_date: 'Le',
          status: 'Statut',
          client: 'Client',
          walk_in_customer: 'Client de passage',
          unknown_customer: 'Inconnu',
          cashier_default: 'Caisse Pro',
          manager_default: 'Gestionnaire Caisse',
          filters: {
            all: 'Tout',
            creation: 'Ajouts',
            stock_change: 'Flux Stock',
            alert: 'Alertes',
            sale: 'Ventes',
            credit: 'Crédits'
          },
          titles: {
            sale_credit: 'Vente à crédit enregistrée',
            sale_normal: 'Vente enregistrée',
            credit_paid: 'Crédit entièrement remboursé',
            credit_pending: 'Crédit client en cours',
            product_updated_offline: 'Produit mis à jour (Hors-ligne)',
            product_updated: 'Produit mis à jour',
            product_created_offline: 'Nouveau produit créé (Hors-ligne)',
            product_created: 'Nouveau produit créé',
            stock_replenished: 'Stock réapprovisionné',
            stock_decreased: 'Stock diminué',
            stock_min_alert: 'Alerte : Stock minimal atteint',
            product_archived_offline: 'Produit archivé (Hors-ligne)',
            product_archived: 'Produit archivé'
          },
          statuses: {
            applied: 'Appliqué',
            success: 'Réussi',
            critical: 'Seuil critique',
            paid: 'Payé',
            settled: 'Soldé',
            unpaid: 'Non payé',
            credit: 'À Crédit',
            alert: 'Alerte',
            tracked: 'Suivi'
          },
          modes: {
            offline_edit: 'MODIFICATION HORS-LIGNE',
            offline_create: 'CRÉATION HORS-LIGNE',
            edit: 'MODIFICATION',
            create: 'CRÉATION',
            offline_replenishment: 'RÉAPPROVISIONNEMENT HORS-LIGNE',
            offline_withdrawal: 'PRÉLÈVEMENT HORS-LIGNE',
            replenishment: 'RÉAPPROVISIONNEMENT',
            withdrawal: 'PRÉLÈVEMENT',
            monitoring: 'SURVEILLANCE',
            offline_delete: 'SUPPRESSION HORS-LIGNE',
            archiving: 'ARCHIVAGE',
            sale: 'VENTE',
            credit: 'CRÉDIT'
          },
          labels: {
            expense: 'Dépense',
            remaining: 'Reste',
            initial_units: 'unités initiales',
            new_stock: 'Nouveau',
            units: 'unités',
            units_remaining: 'unités restantes',
            offline_update_info: 'Enregistrement de la modification de produit hors-ligne. Synchronisation automatique ultérieure.',
            offline_create_info: 'Nouveau produit créé hors-ligne ! Il apparaîtra et sera synchronisé dès le retour du réseau.',
            offline_stock_info: 'Ajustement de stock enregistré hors-ligne.',
            offline_delete_info: 'Suppression de produit enregistrée hors-ligne.',
            price_prefix: 'Prix'
          }
        },
        stats: {
          total_products: 'Total Produits',
          items: 'articles',
          stock_value: 'Valeur du Stock'
        },
        search_placeholder: 'Rechercher par nom, code-barres...',
        table: {
          product: 'Produit',
          category: 'Catégorie',
          price: 'Prix',
          stock: 'Stock',
          image: 'Image',
          actions: 'Actions',
          barcode: 'Code-barres'
        },
        no_products: 'Aucun produit trouvé',
        try_another: 'Essayez un autre mot-clé ou catégorie',
        unclassified: 'Non classé',
        delete_product: 'Supprimer le produit',
        delete_confirm: 'Êtes-vous sûr de vouloir supprimer ce produit ? Cette action est irréversible.',
        form: {
          title_add: 'Nouveau Produit',
          title_edit: 'Modifier le Produit',
          name: 'Nom du produit',
          name_placeholder: 'Ex: Savon de Marseille',
          description: 'Description (facultatif)',
          barcode: 'Code-barres',
          barcode_placeholder: 'Scannez ou saisissez la référence...',
          stock: 'Stock initial',
          min_stock: 'Stock d\'alerte',
          min_stock_abbrev: 'Stock min',
          price: 'Prix de vente',
          cost: 'Prix d\'achat',
          save: 'Enregistrer le produit',
          image: 'Image du produit',
          select_image: 'Choisir une image',
          change_image: 'Changer l\'image',
          supported_formats: 'PNG, JPG jusqu\'à 5Mo',
          select_category: 'Sélectionner une catégorie',
          category_name_placeholder: 'Nom de la catégorie...',
          initial_stock: 'Stock initial',
          buy_price: 'Prix d\'achat',
          sell_price: 'Prix de vente'
        }
      },
      sales: {
        title: 'Historique des Ventes',
        subtitle: 'Visualisez et analysez vos transactions passées',
        all_cashiers: 'Tous les caissiers',
        search_placeholder: 'Rechercher par référence...',
        search_customer_placeholder: 'Rechercher par nom de client...',
        selected_count: '{{count}} sélectionné(s)',
        transaction_items: 'Articles de la transaction',
        financial_summary: 'Résumé financier',
        collected_by: 'Encaissé par',
        net_total: 'Total net',
        print_receipt: 'Imprimer le ticket',
        no_sales_found: 'Aucune vente trouvée',
        total_sales: 'Ventes Totales',
        average_sale: 'Panier Moyen',
        by: 'Par',
        pagination_info: 'Affichage {{start}}-{{end}} sur {{total}}',
        filters: {
          all: 'Toutes les dates',
          today: 'Aujourd\'hui',
          week: '7 derniers jours',
          month: 'Ce mois',
          year: 'Cette année'
        },
        export: 'Exporter',
        export_csv: 'Exporter CSV',
        table: {
          ref: 'Réf',
          date: 'Date',
          amount: 'Montant',
          payment: 'Paiement',
          cashier: 'Caissier',
          customer: 'Client'
        },
        sale_details: 'Détails de la vente',
        items: 'Articles',
        no_items: 'Aucun détail d\'article disponible',
        customer: 'Client',
        transaction_details: 'Détails de la transaction',
        share_details: 'Partager les détails',
        share: 'Partager',
        share_success: 'Facture partagée avec succès !',
        copied_to_clipboard: 'Détails de la facture copiés dans le presse-papiers !'
      },
      onboarding: {
        welcome: 'Bienvenue sur Caisse Pro',
        setup_shop: 'Commençons par configurer votre boutique.',
        your_shops: 'Vos boutiques',
        choose_shop: 'Choisissez une boutique pour continuer.',
        create_new_shop: 'Créer une nouvelle boutique',
        create_button: 'Créer ma boutique',
        back_to_app: 'Retour à l\'application',
        form: {
          shop_name: 'Nom de la boutique',
          shop_name_placeholder: 'Ex: Épicerie du Quartier',
          phone: 'Numéro de téléphone',
          phone_placeholder: 'Ex: +221 77 000 00 00',
          address: 'Adresse de la boutique',
          address_placeholder: 'Ex: Dakar, Plateau'
        },
        errors: {
          generic: 'Erreur lors de la création. Vérifiez votre connexion.',
          permission_denied: 'Permission refusée. Votre e-mail doit peut-être être vérifié.'
        }
      },
      subscription: {
        title: 'Propulsez votre commerce au niveau supérieur',
        subtitle: 'Investissez dans l\'excellence opérationnelle avec des forfaits pensés pour la réalité de votre boutique.',
        evolutive_offer: 'Offre Évolutive',
        current_plan: 'Forfait Actuel',
        premium_choice: 'Premium Choice',
        per_month: '/ mois',
        active_protected: 'Actif et Protégé',
        upgrade_to: 'Passer au Plan {{name}}',
        custom_deployment: {
          title: 'Call Center et Support Téléphonique',
          description: 'Besoin d\'aide immédiate, d\'une assistance guidée ou d\'un déploiement personnalisé ? Nos conseillers sont à votre écoute au téléphone.',
          button: 'Contacter le Call Center',
          hint: 'Assistance directe 7j/7 • Réponse immédiate'
        },
        plans: {
          free: {
            name: 'Gratuit',
            description: 'Pour débuter sereinement',
            features: [
              '1 utilisateur unique',
              'Jusqu\'à 50 produits',
              'Ventes et Inventaire de base',
              'Notifications quotidiennes',
              'Mode hors-ligne'
            ]
          },
          standard: {
            name: 'Standard',
            description: 'Pour la croissance active',
            features: [
              '3 utilisateurs (Admin + Caissiers)',
              'Jusqu\'à 500 produits',
              'Gestion des Charges Fixes',
              'Alertes de stock faible',
              'Notifications temps réel',
              'Rapports WhatsApp quotidiens'
            ]
          },
          premium: {
            name: 'Premium',
            description: 'Contrôle total et Analytique',
            features: [
              'Utilisateurs illimités',
              'Produits illimités',
              'Gestion Complète des Salaires',
              'Analyses de rentabilité',
              'Export PDF / Excel illimités',
              'Support prioritaire 24/7'
            ]
          }
        }
      },
      credits: {
        title: 'Gestion des Crédits',
        subtitle: 'Suivez les dettes clients et les remboursements',
        total_debt: 'Dette Totale',
        active_credits: 'Crédits Actifs',
        search_placeholder: 'Rechercher un client...',
        remaining: 'Reste à payer',
        paid: 'Payé',
        partial: 'Partiel',
        unpaid: 'Non payé',
        pay: 'Rembourser',
        healthy_situation: 'Situation saine',
        no_pending_credits: 'Aucun crédit en attente pour le moment.',
        delete_title: 'Supprimer le crédit',
        delete_message: 'Êtes-vous sûr de vouloir supprimer cet enregistrement de crédit ?',
        status: {
          paid: 'Payé',
          partial: 'Partiel',
          pending: 'En attente'
        },
        action_pay: 'Payer',
        repayment_modal: {
          title: 'Remboursement',
          customer_label: 'Enregistrer un paiement pour',
          total_credit: 'Total Crédit',
          remaining: 'Reste à payer',
          amount_paid: 'Montant versé',
          confirm: 'Confirmer le paiement'
        }
      },
      expenses: {
        title: 'Charges & Salaires',
        subtitle: 'Gérez vos coûts fixes et la paie',
        monthly_salary_mass: 'Masse Salariale Mensuelle',
        monthly_fixed_charges: 'Charges Fixes ce mois',
        salaries_paid_this_month: 'Salaires versés',
        new_employee: 'Nouvel Employé',
        new_charge: 'Nouvelle Charge',
        no_data: 'Aucun enregistrement',
        add_item_hint: 'Ajoutez votre première charge ou votre premier employé pour commencer le suivi.',
        record_details: 'Détails de l\'enregistrement',
        tabs: {
          salaries: 'Salaries',
          fixed: 'Charges Fixes'
        },
        table: {
          employee: 'Employé',
          position: 'Poste',
          salary: 'Salaire',
          progression: 'Progression',
          designation: 'Désignation',
          category: 'Catégorie'
        },
        form: {
          full_name: 'Nom complet',
          charge_name: 'Nom de la charge',
          monthly_amount: 'Montant mensuel',
          period: 'Période'
        },
        categories: {
          rent: 'Loyer',
          electricity: 'Électricité',
          water: 'Eau',
          internet: 'Internet',
          transport: 'Transport',
          other: 'Autre'
        },
        payment_notif_title: 'Paiement de Salaire',
        payment_notif_message: 'Le salaire de {{name}} pour {{month}} a été marqué comme payé.',
        new_payment_notif_title: 'Nouvel Enregistrement',
        new_payment_notif_message: 'Un paiement de salaire pour {{name}} a été enregistré.',
        delete_title: 'Supprimer {{category}}',
        delete_message: 'Êtes-vous sûr de vouloir supprimer cet élément ?'
      },
      settings: {
        title: 'Paramètres',
        subtitle: 'Gérez les informations et configurations de votre boutique',
        organization: 'Organisation',
        org_name: 'Nom de la boutique',
        currency: 'Devise (CFA, $, €...)',
        address: 'Adresse',
        phone: 'Téléphone',
        team: 'Équipe',
        role_owner: 'Propriétaire',
        role_admin: 'Administrateur',
        role_cashier: 'Caissier',
        invite_member: 'Inviter un membre',
        email: 'Adresse email',
        name: 'Nom complet',
        role: 'Rôle',
        send_invite: 'Envoyer l\'invitation',
        public_profile: 'Profil public',
        toast_success: 'Paramètres de la boutique mis à jour',
        footer_hint: 'Les coordonnées saisies ici seront affichées sur vos reçus et factures numériques.',
        form: {
          business_id: 'Identifiant Commercial',
          currency: 'Devise Opérationnelle',
          email: 'Email Professionnel',
          phone: 'Téléphone fixe / Mobile',
          whatsapp: 'Numéro WhatsApp Business',
          address: 'Adresse Physique',
          address_placeholder: 'Quartier, Rue, Ville...'
        },
        team_mgmt: 'Gestion de l\'Équipe',
        restricted_access: 'Accès Restreint',
        owner_only_message: 'Seul le propriétaire de la boutique a accès aux paramètres et à la gestion de l\'équipe.',
        admin_access: 'Accès Administrateur',
        admin_message: 'Vous disposez des privilèges d\'administration système. Vous pouvez consulter et gérer la configuration globale de l\'application.'
      },
      team: {
        title: 'Gestion de l\'Équipe',
        subtitle: 'Gérez vos collaborateurs et leurs accès',
        alert_restricted: '🔒 Accès Restreint : Seul le propriétaire peut gérer l\'équipe.',
        alert_not_verified: '🔒 Email non vérifié : Vérifiez votre compte pour inviter des membres.',
        invite_member: 'Inviter un membre',
        loading: 'Chargement de l\'équipe...',
        alerts: {
          user_not_found: 'Utilisateur non trouvé. Vérifiez l\'adresse e-mail.',
          already_member: 'Cet utilisateur est déjà membre de l\'équipe.'
        },
        delete_title: 'Retirer du membre',
        delete_message: 'Voulez-vous vraiment retirer ce membre de l\'équipe ?',
        table: {
          member: 'Membre',
          role: 'Rôle',
          status: 'Statut',
          joined: 'Arrivée',
          actions: 'Actions'
        },
        no_members: 'Aucun collaborateur',
        start_inviting: 'Commencez par inviter des membres à rejoindre votre boutique.',
        member_since: 'Membre depuis',
        no_members_hint: 'INVITEZ VOTRE ÉQUIPE POUR COMMENCER',
        permissions_title: 'Permissions & Accès',
        permissions: {
          edit_products: {
            title: 'Modifier les produits',
            desc: 'Peut créer et modifier des articles'
          },
          edit_prices: {
            title: 'Gérer les prix',
            desc: 'Autorisation de modifier les prix de vente'
          },
          delete_products: {
            title: 'Suppression',
            desc: 'Peut supprimer des articles du stock'
          },
          manage_categories: {
            title: 'Catégories',
            desc: 'Gérer l\'organisation des rayons'
          },
          view_reports: {
            title: 'Rapports & Stats',
            desc: 'Accès aux chiffres d\'affaires et performances'
          }
        },
        roles: {
          owner: {
            title: 'Propriétaire',
            desc: 'Accès total & Gestion de compte'
          },
          admin: {
            title: 'Administrateur',
            desc: 'Gestion stocks & Ventes'
          }
        },
        status: {
          active: 'Actif',
          pending: 'En attente'
        },
        matrix: {
          title: 'Matrice des Permissions',
          subtitle: 'CONTRÔLE DES ACCÈS PAR RÔLE',
          limited_role: 'ACCÈS LIMITÉ'
        },
        owner_notice_start: 'Note : Le',
        owner_notice_end: 'possède toujours tous les droits et ne peut pas être modifié.',
        new_invite: 'Nouvelle Invitation',
        invite_subtitle: 'AJOUTER UN MEMBRE À L\'ÉQUIPE',
        form: {
          email_label: 'ADRESSE E-MAIL',
          name_label: 'NOM COMPLET',
          role_assignment: 'ATTRIBUTION DU RÔLE',
          default_member_name: 'Nouveau Membre'
        },
        share: {
          title: 'Invitation créée !',
          subtitle: 'Le membre a été ajouté à la base de données.',
          explanation: 'L\'invitation n\'est pas envoyée automatiquement par e-mail. Veuillez envoyer manuellement le lien ci-dessous à votre collaborateur.',
          subject: 'Invitation à rejoindre',
          body_start: 'Bonjour, je vous invite à rejoindre mon commerce sur Caisse Pro :',
          body_link: 'Accédez à l\'application ici',
          body_end: 'Une fois connecté, vous aurez automatiquement accès à la boutique.',
          invite_code: 'Code d\'invitation',
          button_email: 'Envoyer par E-mail',
          button_whatsapp: 'Envoyer par WhatsApp',
          button_copy: 'Copier le lien'
        }
      },
      login: {
        subtitle_login: 'La gestion simplifiée pour votre commerce',
        subtitle_register: 'Créez votre compte commerçant',
        resend_btn: 'Renvoyer l\'e-mail',
        forgot_password: 'Mot de passe oublié ?',
        login_submit: 'Se connecter',
        register_submit: 'S\'inscrire',
        google_login: 'Continuer avec Google',
        separator: 'ou',
        have_account: 'Déjà un compte ? Connectez-vous',
        no_account: 'Pas encore de compte ? Inscrivez-vous',
        footer: 'Caisse Pro © 2026 • Afrique de l\'Ouest',
        form: {
          full_name: 'Nom complet',
          full_name_placeholder: 'Votre nom',
          email: 'E-mail',
          password: 'Mot de passe',
          invite_code: 'Code d\'invitation (facultatif)'
        },
        alerts: {
          email_required_reset: 'Veuillez saisir votre e-mail pour réinitialiser le mot de passe.',
          reset_link_sent: '✅ Un lien de réinitialisation a été envoyé à {{email}}',
          reset_error: 'Erreur : {{message}}',
          email_send_fail: 'impossible d\'envoyer l\'e-mail',
          resend_success: '✅ Un nouveau lien de vérification a été envoyé !',
          resend_error: 'Erreur lors de l\'envoi : {{message}}',
          connectivity_issue: 'vérifiez votre connexion',
          password_too_short: 'Le mot de passe doit faire au moins 6 caractères',
          signup_success_with_verify: '✅ Inscription réussie ! Un lien de vérification a été envoyé à {{email}}. Veuillez cliquer sur ce lien pour activer votre compte.',
          signup_success_no_verify: '✅ Compte créé ! Connectez-vous et vérifiez votre boîte mail.',
          email_not_enabled: 'La connexion par e-mail n\'est pas activée dans votre console Firebase (Authentication > Sign-in method).',
          invalid_credentials: 'E-mail ou mot de passe incorrect.',
          email_in_use: 'Cet e-mail est déjà utilisé par un autre compte.',
          popup_closed: 'La fenêtre de connexion Google a été fermée avant la fin. Veuillez réessayer ou utiliser l\'e-mail.',
          generic_error: 'Une erreur est survenue lors de la connexion.',
          unauthorized_domain: 'Le domaine "localhost" n\'est pas autorisé dans votre console Firebase (Authentication > Settings > Authorized domains).',
          popup_blocked: 'Le popup de connexion a été bloqué par votre navigateur.',
          google_error: 'Erreur lors de la connexion Google.',
          invalid_invite_code: 'Code d\'invitation invalide ou expiré.'
        },
        verification: {
          title: 'Action Requise : Vérification d\'E-mail',
          subtitle: 'Vérifiez votre boîte mail ({{email}}) pour débloquer toutes les fonctionnalités.',
          resend: 'Renvoyer l\'e-mail',
          sent: 'E-mail envoyé !',
          refresh: 'J\'ai vérifié'
        }
      },
      modals: {
        delete: {
          title_product: 'Supprimer le produit',
          title_category: 'Supprimer la catégorie',
          title_member: 'Supprimer le membre',
          title_expense: 'Supprimer la charge',
          title_salary: 'Supprimer l\'employé',
          title_credit: 'Supprimer le crédit',
          title_notif: 'Supprimer la notification',
          message_generic: 'Êtes-vous sûr de vouloir supprimer cet élément ? Cette action est irréversible.',
          message_credit: 'Êtes-vous sûr de vouloir supprimer cet enregistrement de crédit ? Cette action est définitive.',
          message_member: 'Êtes-vous sûr de vouloir retirer ce membre de votre équipe ? Il n\'aura plus accès à votre boutique.',
          confirm: 'Supprimer',
          cancel: 'Annuler'
        }
      },
      common: {
        copied: 'Copié !',
        profile: 'Profil',
        logout: 'Se déconnecter',
        logout_confirm: 'Êtes-vous sûr de vouloir vous déconnecter ?',
        save: 'Sauvegarder',
        cancel: 'Annuler',
        delete: 'Supprimer',
        confirm: 'Confirmer',
        search: 'Rechercher...',
        loading: 'Chargement...',
        no_data: 'Aucune donnée disponible',
        actions: 'Actions',
        error: 'Une erreur est survenue',
        previous: 'Précédent',
        next: 'Suivant',
        page: 'Page',
        total: 'Total',
        status: 'Statut',
        add: 'Ajouter',
        update: 'Mettre à jour',
        edit: 'Modifier',
        amount: 'Montant',
        id: 'ID',
        date: 'Date',
        organization: 'Organisation',
        my_shop: 'Ma Boutique',
        menu: 'Menu',
        quick_nav: 'NAVIGATION RAPIDE',
        back_to_dashboard: 'RETOUR AU TABLEAU DE BORD',
        language: 'Langue',
        details: 'Détails',
        admin: 'Admin',
        enabled: 'Activé',
        disabled: 'Désactivé',
        connectivity: {
          online: 'En ligne',
          offline: 'Hors-ligne',
          syncing: 'Sync...',
          synced: 'À jour',
          pending: 'En attente'
        }
      },
      notifications: {
        title: 'Notifications',
        unread_count: '{{count}} nouveaux messages',
        new_sale: 'Nouvelle Vente',
        low_stock: 'Stock Faible',
        payment_success: 'Paiement Réussi'
      }
    }
  },
  en: {
    translation: {
      nav: {
        dashboard: 'Dashboard',
        pos: 'POS',
        inventory: 'Inventory',
        sales: 'History',
        credits: 'Credits',
        expenses: 'Expenses & Salaries',
        subscription: 'Subscription',
        settings: 'Settings',
        logout: 'Logout'
      },
      dashboard: {
        title: 'Dashboard',
        welcome: 'Welcome back',
        estate: 'Here is the state of your business',
        share_report: 'Share report',
        report_copied: 'Report copied! You can now paste it on WhatsApp.',
        stats: {
          revenue: 'Daily Revenue',
          sales_count: 'Number of Sales',
          low_stock: 'Stock Alerts',
          credits: 'Active Credits'
        },
        sales_analytics: 'Sales Analytics',
        time_evolution: 'TIME EVOLUTION',
        week: 'WEEK',
        month: 'MONTH',
        recent_sales: 'Sales',
        last_24h: 'Last 24h',
        view_all: 'VIEW ALL HISTORY',
        no_recent_activity: 'No activity',
        sales_will_appear: 'Sales will appear here',
        low_stock_alerts: 'Low Stock Alerts',
        items_to_restock: 'Items to restock',
        critical_products: 'critical products',
        all_indicators_green: 'All lights are green',
        stock_optimal: 'Your stock is currently optimal',
        restricted_access: 'Restricted access',
        no_permission: 'You do not have permission to view performance reports and statistics.'
      },
      pos: {
        catalog: 'Catalog',
        search_placeholder: 'Search product or scan...',
        categories: 'Categories',
        all_categories: 'All products',
        cart: 'Cart',
        empty_cart: 'Empty Cart',
        scan_to_start: 'Scan an item or select it from the catalog',
        subtotal: 'Subtotal',
        discount: 'Discount',
        total: 'Total to pay',
        checkout: 'Complete Sale',
        checkout_confirm: 'Confirm checkout?',
        clear_cart: 'Clear',
        clear_cart_confirm: 'Are you sure you want to clear the cart?',
        payment_method: 'Payment Options',
        cash: 'Cash',
        mobile_money: 'Mobile Money',
        card: 'Card',
        credit: 'Credit',
        complete_sale: 'Complete sale',
        sale_success: 'Sale recorded successfully!',
        customer_name: 'Customer Name',
        customer_optional: 'Customer name (optional)...',
        customer_required: 'Customer name (required)...',
        customer_name_required_for_credit: 'Please enter customer name for credit sale.',
        amount_received: 'Amount received',
        change_to_return: 'Change to return',
        insufficient_fund: 'Insufficient funds',
        insufficient_stock: 'Insufficient stock!',
        out_of_stock: 'Out of stock!',
        out_of_stock_abbrev: 'Out',
        barcode_not_found: 'Product with code "{{barcode}}" not found.',
        email_not_verified: '🔒 Action Forbidden: Your email is not verified. \n\nPlease click on the link sent to your email address to enable checkouts.',
        low_stock_title: 'Low Stock!',
        low_stock_message: 'Stock of "{{name}}" is almost empty ({{stock}} remaining).',
        new_sale_title: 'New Sale',
        new_sale_message: 'A sale of {{total}} was made by {{cashier}}.',
        direct_sale: 'Direct sale',
        scan: 'Scan',
        units: 'U',
        quantity: 'Qty',
        total_items: 'Number of items',
        receipt: 'Receipt',
        print: 'Print',
        finish: 'Finish',
        ref: 'Ref',
        on_order: 'On order',
        secure_transaction: 'Secure transaction',
        net_to_receive: 'Net to receive',
        total_sum: 'Total sum'
      },
      inventory: {
        title: 'Inventory',
        add_product: 'Add product',
        new_product: 'New Product',
        edit_product: 'Edit Product',
        manage_categories: 'Manage categories',
        create_first_category: 'Create your first category above',
        no_products_to_export: 'No products to export',
        export_success: 'Inventory exported successfully',
        subtitle: 'Manage your products, stocks, and categories',
        categories: 'Categories',
        timeline: {
          direct_traceability: 'Direct Traceability',
          title: 'Actions and History',
          subtitle: 'Real-time activity feed of your stocks updated during your operations.',
          reset_confirm: 'Do you want to delete all local history of your inventory actions?',
          reset_success: 'Activity history reset.',
          reset_tooltip: 'Reset local history',
          no_actions: 'No actions recorded',
          no_actions_desc: 'Create products, adjust stocks, or make sales and credits to automatically build history without fake data.',
          by_user: 'By',
          at_time: 'at',
          on_date: 'On',
          status: 'Status',
          client: 'Customer',
          walk_in_customer: 'Walk-in customer',
          unknown_customer: 'Unknown',
          cashier_default: 'Caisse Pro',
          manager_default: 'Register Manager',
          filters: {
            all: 'All',
            creation: 'Additions',
            stock_change: 'Stock Flow',
            alert: 'Alerts',
            sale: 'Sales',
            credit: 'Credits'
          },
          titles: {
            sale_credit: 'Credit sale recorded',
            sale_normal: 'Sale recorded',
            credit_paid: 'Credit fully refunded',
            credit_pending: 'Customer credit pending',
            product_updated_offline: 'Product updated (Offline)',
            product_updated: 'Product updated',
            product_created_offline: 'New product created (Offline)',
            product_created: 'New product created',
            stock_replenished: 'Stock replenished',
            stock_decreased: 'Stock decreased',
            stock_min_alert: 'Alert: Minimum stock reached',
            product_archived_offline: 'Product archived (Offline)',
            product_archived: 'Product archived'
          },
          statuses: {
            applied: 'Applied',
            success: 'Success',
            critical: 'Critical threshold',
            paid: 'Paid',
            settled: 'Settled',
            unpaid: 'Unpaid',
            credit: 'On Credit',
            alert: 'Alert',
            tracked: 'Tracked'
          },
          modes: {
            offline_edit: 'OFFLINE MODIFICATION',
            offline_create: 'OFFLINE CREATION',
            edit: 'MODIFICATION',
            create: 'CREATION',
            offline_replenishment: 'OFFLINE REPLENISHMENT',
            offline_withdrawal: 'OFFLINE WITHDRAWAL',
            replenishment: 'REPLENISHMENT',
            withdrawal: 'WITHDRAWAL',
            monitoring: 'MONITORING',
            offline_delete: 'OFFLINE DELETION',
            archiving: 'ARCHIVING',
            sale: 'SALE',
            credit: 'CREDIT'
          },
          labels: {
            expense: 'Expense',
            remaining: 'Remaining',
            initial_units: 'initial units',
            new_stock: 'New',
            units: 'units',
            units_remaining: 'remaining units',
            offline_update_info: 'Offline product edit saved. Automatic synchronization later.',
            offline_create_info: 'New product created offline! It will sync once network returns.',
            offline_stock_info: 'Stock adjustment saved offline.',
            offline_delete_info: 'Product deletion saved offline.',
            price_prefix: 'Price'
          }
        },
        stats: {
          total_products: 'Total Products',
          items: 'items',
          stock_value: 'Stock Value'
        },
        search_placeholder: 'Search by name, barcode...',
        table: {
          product: 'Product',
          category: 'Category',
          price: 'Price',
          stock: 'Stock',
          image: 'Image',
          actions: 'Actions',
          barcode: 'Barcode'
        },
        no_products: 'No products found',
        try_another: 'Try another keyword or category',
        unclassified: 'Unclassified',
        delete_product: 'Delete product',
        delete_confirm: 'Are you sure you want to delete this product? This action is irreversible.',
        form: {
          title_add: 'New Product',
          title_edit: 'Edit Product',
          name: 'Product name',
          name_placeholder: 'Ex: Dish Soap',
          description: 'Description (optional)',
          barcode: 'Barcode',
          barcode_placeholder: 'Scan or enter reference...',
          stock: 'Initial stock',
          min_stock: 'Alert stock',
          min_stock_abbrev: 'Min stock',
          price: 'Sale price',
          cost: 'Purchase price',
          save: 'Save product',
          image: 'Product image',
          select_image: 'Choose an image',
          change_image: 'Change image',
          supported_formats: 'PNG, JPG up to 5MB',
          select_category: 'Select a category',
          category_name_placeholder: 'Category name...',
          initial_stock: 'Initial Stock',
          buy_price: 'Purchase Price',
          sell_price: 'Sale Price'
        }
      },
      sales: {
        title: 'Sales History',
        subtitle: 'View and analyze your past transactions',
        all_cashiers: 'All cashiers',
        search_placeholder: 'Search by reference...',
        search_customer_placeholder: 'Search by customer name...',
        selected_count: '{{count}} selected',
        transaction_items: 'Transaction Items',
        financial_summary: 'Financial Summary',
        collected_by: 'Collected by',
        net_total: 'Net Total',
        print_receipt: 'Print Receipt',
        no_sales_found: 'No sales found',
        total_sales: 'Total Sales',
        average_sale: 'Average Sale',
        by: 'By',
        pagination_info: 'Showing {{start}}-{{end}} of {{total}}',
        filters: {
          all: 'All dates',
          today: 'Today',
          week: 'Last 7 days',
          month: 'This month',
          year: 'This year'
        },
        export: 'Export',
        export_csv: 'Export CSV',
        table: {
          ref: 'Ref',
          date: 'Date',
          amount: 'Amount',
          payment: 'Payment',
          cashier: 'Cashier',
          customer: 'Customer'
        },
        sale_details: 'Sale details',
        items: 'Items',
        no_items: 'No item details available',
        customer: 'Customer',
        transaction_details: 'Transaction Details',
        share_details: 'Share receipt details',
        share: 'Share',
        share_success: 'Receipt shared successfully!',
        copied_to_clipboard: 'Receipt details copied to clipboard!'
      },
      onboarding: {
        welcome: 'Welcome to Caisse Pro',
        setup_shop: 'Let\'s start by setting up your shop.',
        your_shops: 'Your shops',
        choose_shop: 'Choose a shop to continue.',
        create_new_shop: 'Create a new shop',
        create_button: 'Create my shop',
        back_to_app: 'Back to application',
        form: {
          shop_name: 'Shop Name',
          shop_name_placeholder: 'Ex: Corner Grocery Store',
          phone: 'Phone Number',
          phone_placeholder: 'Ex: +221 77 000 00 00',
          address: 'Shop Address',
          address_placeholder: 'Ex: Dakar, Plateau'
        },
        errors: {
          generic: 'Error during creation. Check your connection.',
          permission_denied: 'Permission denied. Your email may need to be verified.'
        }
      },
      subscription: {
        title: 'Take your business to the next level',
        subtitle: 'Invest in operational excellence with plans designed for your shop\'s reality.',
        evolutive_offer: 'Scalable Offer',
        current_plan: 'Current Plan',
        premium_choice: 'Premium Choice',
        per_month: '/ month',
        active_protected: 'Active & Protected',
        upgrade_to: 'Upgrade to {{name}} Plan',
        custom_deployment: {
          title: 'Call Center & Phone Support',
          description: 'Need immediate help, guided setup, or custom multi-store deployment? Our phone advisors are ready to assist you.',
          button: 'Contact Call Center',
          hint: 'Direct 7/7 Support • Immediate Response'
        },
        plans: {
          free: {
            name: 'Free',
            description: 'To start smoothly',
            features: [
              '1 unique user',
              'Up to 50 products',
              'Basic Sales & Inventory',
              'Daily notifications',
              'Offline mode'
            ]
          },
          standard: {
            name: 'Standard',
            description: 'For active growth',
            features: [
              '3 users (Admin + Cashiers)',
              'Up to 500 products',
              'Fixed Charges Management',
              'Low stock alerts',
              'Real-time notifications',
              'Daily WhatsApp reports'
            ]
          },
          premium: {
            name: 'Premium',
            description: 'Full Control & Analytics',
            features: [
              'Unlimited users',
              'Unlimited products',
              'Full Payroll Management',
              'Profitability analysis',
              'Unlimited PDF / Excel export',
              '24/7 priority support'
            ]
          }
        }
      },
      credits: {
        title: 'Credit Management',
        subtitle: 'Track customer debts and repayments',
        total_debt: 'Total Debt',
        active_credits: 'Active Credits',
        search_placeholder: 'Search for a customer...',
        remaining: 'Remaining to pay',
        paid: 'Paid',
        partial: 'Partial',
        unpaid: 'Unpaid',
        pay: 'Repay',
        healthy_situation: 'Healthy Situation',
        no_pending_credits: 'No pending credits at the moment.',
        delete_title: 'Delete Credit',
        delete_message: 'Are you sure you want to delete this credit record?',
        status: {
          paid: 'Paid',
          partial: 'Partial',
          pending: 'Pending'
        },
        action_pay: 'Pay',
        repayment_modal: {
          title: 'Repayment',
          customer_label: 'Record a payment for',
          total_credit: 'Total Credit',
          remaining: 'Remaining to pay',
          amount_paid: 'Amount paid',
          confirm: 'Confirm payment'
        }
      },
      expenses: {
        title: 'Expenses & Salaries',
        subtitle: 'Manage fixed costs and payroll',
        monthly_salary_mass: 'Monthly Salary Mass',
        monthly_fixed_charges: 'Fixed Charges this month',
        salaries_paid_this_month: 'Salaries paid',
        new_employee: 'New Employee',
        new_charge: 'New Charge',
        no_data: 'No records found',
        add_item_hint: 'Add your first charge or employee to start tracking.',
        record_details: 'Record Details',
        tabs: {
          salaries: 'Salaries',
          fixed: 'Fixed Charges'
        },
        table: {
          employee: 'Employee',
          position: 'Position',
          salary: 'Salary',
          progression: 'Progression',
          designation: 'Designation',
          category: 'Category'
        },
        form: {
          full_name: 'Full Name',
          charge_name: 'Charge Name',
          monthly_amount: 'Monthly Amount',
          period: 'Period'
        },
        categories: {
          rent: 'Rent',
          electricity: 'Electricity',
          water: 'Water',
          internet: 'Internet',
          transport: 'Transport',
          other: 'Other'
        },
        payment_notif_title: 'Salary Payment',
        payment_notif_message: '{{name}}\'s salary for {{month}} has been marked as paid.',
        new_payment_notif_title: 'New Salary Record',
        new_payment_notif_message: 'A salary payment for {{name}} has been recorded.',
        delete_title: 'Delete {{category}}',
        delete_message: 'Are you sure you want to delete this item?'
      },
      settings: {
        title: 'Settings',
        subtitle: 'Manage your shop information and configurations',
        organization: 'Organization',
        org_name: 'Shop name',
        currency: 'Currency (CFA, $, €...)',
        address: 'Address',
        phone: 'Phone',
        team: 'Team',
        role_owner: 'Owner',
        role_admin: 'Administrator',
        role_cashier: 'Cashier',
        invite_member: 'Invite member',
        email: 'Email address',
        name: 'Full name',
        role: 'Role',
        send_invite: 'Send invite',
        public_profile: 'Public profile',
        toast_success: 'Shop settings updated',
        footer_hint: 'The details entered here will be displayed on your digital receipts and invoices.',
        form: {
          business_id: 'Business Identifier',
          currency: 'Operational Currency',
          email: 'Professional Email',
          phone: 'Fixed Phone / Mobile',
          whatsapp: 'Business whatsapp Number',
          address: 'Physical Address',
          address_placeholder: 'Neighborhood, Street, City...'
        },
        team_mgmt: 'Team Management',
        restricted_access: 'Restricted Access',
        owner_only_message: 'Only the shop owner has access to settings and team management.',
        admin_access: 'Admin Access',
        admin_message: 'You have system administrator privileges. You can view and manage the global application configuration.'
      },
      team: {
        title: 'Team Management',
        subtitle: 'Manage your collaborators and their access',
        alert_restricted: '🔒 Restricted Access: Only the owner can manage the team.',
        alert_not_verified: '🔒 Email not verified: Verify your account to invite members.',
        invite_member: 'Invite Member',
        loading: 'Loading team...',
        alerts: {
          user_not_found: 'User not found. Check the email address.',
          already_member: 'This user is already a team member.'
        },
        delete_title: 'Remove Member',
        delete_message: 'Are you sure you want to remove this member from the team?',
        table: {
          member: 'Member',
          role: 'Role',
          status: 'Status',
          joined: 'Joined',
          actions: 'Actions'
        },
        no_members: 'No collaborators',
        start_inviting: 'Start by inviting members to join your shop.',
        member_since: 'Member since',
        no_members_hint: 'INVITE YOUR TEAM TO GET STARTED',
        permissions_title: 'Permissions & Access',
        permissions: {
          edit_products: {
            title: 'Edit Products',
            desc: 'Can create and modify items'
          },
          edit_prices: {
            title: 'Manage Prices',
            desc: 'Permission to change selling prices'
          },
          delete_products: {
            title: 'Delete Products',
            desc: 'Can remove items from stock'
          },
          manage_categories: {
            title: 'Categories',
            desc: 'Manage store categories'
          },
          view_reports: {
            title: 'Reports & Stats',
            desc: 'Access to revenue and performance'
          }
        },
        roles: {
          owner: {
            title: 'Owner',
            desc: 'Full access & Account management'
          },
          admin: {
            title: 'Administrator',
            desc: 'Stock management & Sales'
          }
        },
        status: {
          active: 'Active',
          pending: 'Pending'
        },
        matrix: {
          title: 'Permissions Matrix',
          subtitle: 'ACCESS CONTROL BY ROLE',
          limited_role: 'LIMITED ACCESS'
        },
        owner_notice_start: 'Note: The',
        owner_notice_end: 'always has full rights and cannot be modified.',
        new_invite: 'New Invitation',
        invite_subtitle: 'ADD A TEAM MEMBER',
        form: {
          email_label: 'EMAIL ADDRESS',
          name_label: 'FULL NAME',
          role_assignment: 'ROLE ASSIGNMENT',
          default_member_name: 'New Member'
        },
        share: {
          title: 'Invitation created!',
          subtitle: 'Member has been added to the database.',
          explanation: 'The invitation is not sent automatically by email. Please manually send the link below to your collaborator.',
          subject: 'Invitation to join',
          body_start: 'Hello, I invite you to join my business on Caisse Pro:',
          body_link: 'Access the app here',
          body_end: 'Once connected, you will automatically have access to the shop.',
          invite_code: 'Invitation Code',
          button_email: 'Send via Email',
          button_whatsapp: 'Send via WhatsApp',
          button_copy: 'Copy Link'
        }
      },
      login: {
        subtitle_login: 'Simplified management for your business',
        subtitle_register: 'Create your merchant account',
        resend_btn: 'Resend email',
        forgot_password: 'Forgot password?',
        login_submit: 'Login',
        register_submit: 'Sign Up',
        google_login: 'Continue with Google',
        separator: 'or',
        have_account: 'Already have an account? Login',
        no_account: 'No account yet? Sign up',
        footer: 'Caisse Pro © 2026 • West Africa',
        form: {
          full_name: 'Full Name',
          full_name_placeholder: 'Your name',
          email: 'Email',
          password: 'Password',
          invite_code: 'Invitation Code (optional)'
        },
        alerts: {
          email_required_reset: 'Please enter your email to reset the password.',
          reset_link_sent: '✅ A reset link has been sent to {{email}}',
          reset_error: 'Error: {{message}}',
          email_send_fail: 'unable to send email',
          resend_success: '✅ A new verification link has been sent!',
          resend_error: 'Error during sending: {{message}}',
          connectivity_issue: 'check your connection',
          password_too_short: 'Password must be at least 6 characters',
          signup_success_with_verify: '✅ Signup successful! A verification link has been sent to {{email}}. Please click on this link to activate your account.',
          signup_success_no_verify: '✅ Account created! Login and check your email.',
          email_not_enabled: 'Email login is not enabled in your Firebase console (Authentication > Sign-in method).',
          invalid_credentials: 'Incorrect email or password.',
          email_in_use: 'This email is already used by another account.',
          popup_closed: 'The Google login window was closed before completion. Please try again or use email.',
          generic_error: 'An error occurred during login.',
          unauthorized_domain: 'The "localhost" domain is not allowed in your Firebase console (Authentication > Settings > Authorized domains).',
          popup_blocked: 'The login popup was blocked by your browser.',
          google_error: 'Error during Google login.',
          invalid_invite_code: 'Invalid or expired invitation code.'
        },
        verification: {
          title: 'Action Required: Email Verification',
          subtitle: 'Check your mailbox ({{email}}) to unlock all features.',
          resend: 'Resend email',
          sent: 'Email sent!',
          refresh: 'I have verified'
        }
      },
      modals: {
        delete: {
          title_product: 'Delete product',
          title_category: 'Delete category',
          title_member: 'Delete member',
          title_expense: 'Delete expense',
          title_salary: 'Delete employee',
          title_credit: 'Delete credit',
          title_notif: 'Delete notification',
          message_generic: 'Are you sure you want to delete this item? This action is irreversible.',
          message_credit: 'Are you sure you want to delete this credit record? This action is permanent.',
          message_member: 'Are you sure you want to remove this member from your team? They will no longer have access to your shop.',
          confirm: 'Delete',
          cancel: 'Cancel'
        }
      },
      common: {
        copied: 'Copied!',
        profile: 'Profile',
        logout: 'Log out',
        logout_confirm: 'Are you sure you want to log out?',
        save: 'Save',
        cancel: 'Cancel',
        delete: 'Delete',
        confirm: 'Confirm',
        search: 'Search...',
        loading: 'Loading...',
        no_data: 'No data available',
        actions: 'Actions',
        error: 'An error occurred',
        previous: 'Previous',
        next: 'Next',
        page: 'Page',
        total: 'Total',
        status: 'Status',
        add: 'Add',
        update: 'Update',
        edit: 'Edit',
        amount: 'Amount',
        id: 'ID',
        date: 'Date',
        organization: 'Organization',
        my_shop: 'My Shop',
        menu: 'Menu',
        quick_nav: 'QUICK NAVIGATION',
        back_to_dashboard: 'BACK TO DASHBOARD',
        language: 'Language',
        details: 'Details',
        admin: 'Admin',
        enabled: 'Enabled',
        disabled: 'Disabled',
        connectivity: {
          online: 'Online',
          offline: 'Offline',
          syncing: 'Syncing...',
          synced: 'Updated',
          pending: 'Pending'
        }
      },
      notifications: {
        title: 'Notifications',
        unread_count: '{{count}} new messages',
        new_sale: 'New Sale',
        low_stock: 'Low Stock',
        payment_success: 'Payment Succesful'
      }
    }
  }
};

i18n
  .use(LanguageDetector)
  .use(initReactI18next)
  .init({
    resources,
    fallbackLng: 'fr',
    interpolation: {
      escapeValue: false
    }
  });

export default i18n;
