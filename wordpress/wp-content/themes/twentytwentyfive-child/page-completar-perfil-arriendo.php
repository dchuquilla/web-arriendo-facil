<?php
/**
 * Template Name: Completar perfil de arriendo
 *
 * Public legal onboarding page accessed via secure token link.
 * Expects ?selector=...&token=... in the URL.
 *
 * Pide los mismos datos que el registro de inquilinos del sistema interno:
 * identidad, nacionalidad, ingresos y documentos en PDF.
 */
if ( ! defined('ABSPATH') ) { exit; }

/**
 * Cargador de archivo PDF (zona para tocar o arrastrar). El <input> conserva su
 * id y name para que el servidor reciba exactamente los mismos campos.
 */
$agp_drop = static function ( $id, $name, $title, $hint, $required = false, $disabled = false ) {
  ?>
  <div class="agp-drop" data-agp-drop>
    <input class="agp-drop__input" type="file" id="<?php echo esc_attr($id); ?>" name="<?php echo esc_attr($name); ?>" accept="application/pdf,.pdf" <?php echo $required ? 'required' : ''; ?> <?php echo $disabled ? 'disabled' : ''; ?> aria-describedby="<?php echo esc_attr($id); ?>-hint">
    <label class="agp-drop__zone" for="<?php echo esc_attr($id); ?>">
      <span class="agp-drop__icon" aria-hidden="true">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M12 17v-6m0 0-2.5 2.5M12 11l2.5 2.5"/></svg>
      </span>
      <span class="agp-drop__text">
        <strong><?php echo esc_html($title); ?><?php echo $required ? ' <abbr title="' . esc_attr__('Obligatorio', 'twentytwentyfive-child') . '">*</abbr>' : ''; ?></strong>
        <small id="<?php echo esc_attr($id); ?>-hint" data-agp-drop-hint data-default="<?php echo esc_attr($hint); ?>"><?php echo esc_html($hint); ?></small>
      </span>
      <span class="agp-drop__cta" data-agp-drop-cta><?php esc_html_e('Elegir archivo', 'twentytwentyfive-child'); ?></span>
    </label>
    <button type="button" class="agp-drop__clear" data-agp-drop-clear hidden aria-label="<?php esc_attr_e('Quitar archivo', 'twentytwentyfive-child'); ?>">
      <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>
    </button>
  </div>
  <?php
};

get_header();
?>

<main id="main-content" class="afx-main agp af-guest-profile-page" data-agp>
  <div class="agp__bg" aria-hidden="true"><span class="agp__blob agp__blob--a"></span><span class="agp__blob agp__blob--b"></span></div>

  <div class="agp__wrap af-guest-profile-container">
    <section class="agp-card af-guest-profile-card" data-agp-card>

      <header class="agp-hero" data-agp-hero>
        <p class="agp-eyebrow"><?php esc_html_e('Perfil legal de arriendo', 'twentytwentyfive-child'); ?></p>
        <h1 class="agp-title"><?php esc_html_e('Completa tu información', 'twentytwentyfive-child'); ?></h1>
        <p class="agp-lead af-guest-profile-lead">
          <?php esc_html_e('Son dos pasos cortos: tus datos y tus documentos. Tu enlace es personal y solo funciona una vez.', 'twentytwentyfive-child'); ?>
        </p>
        <p id="af-guest-profile-context" class="agp-context af-guest-profile-context"></p>
      </header>

      <div class="agp-body">
        <p id="af-guest-profile-loading" class="agp-loading af-guest-profile-loading" hidden>
          <?php esc_html_e('Validando enlace seguro...', 'twentytwentyfive-child'); ?>
        </p>
        <p id="af-guest-profile-status" class="agp-status af-guest-profile-status" role="status" hidden></p>

        <div class="agp-progress" data-agp-progress aria-live="polite">
          <div class="agp-progress__top">
            <span data-agp-progress-text><?php esc_html_e('Tu avance', 'twentytwentyfive-child'); ?></span>
            <strong data-agp-progress-pct>0%</strong>
          </div>
          <div class="agp-progress__bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" data-agp-progress-bar><i></i></div>
        </div>

        <form id="af-guest-profile-form" class="agp-form af-guest-profile-form" enctype="multipart/form-data" autocomplete="off" novalidate>
          <input type="hidden" name="selector" value="">
          <input type="hidden" name="token" value="">

          <section class="agp-section" data-agp-section>
            <header class="agp-section__head">
              <span class="agp-section__num">1</span>
              <div>
                <h2 class="agp-h2"><?php esc_html_e('Tus datos', 'twentytwentyfive-child'); ?></h2>
                <p><?php esc_html_e('Revisa que estén bien: se usarán en tu contrato.', 'twentytwentyfive-child'); ?></p>
              </div>
            </header>

            <div class="agp-grid">
              <div class="agp-field agp-field--wide">
                <label for="af-gp-name"><?php esc_html_e('Nombre completo', 'twentytwentyfive-child'); ?> <abbr title="<?php esc_attr_e('Obligatorio', 'twentytwentyfive-child'); ?>">*</abbr></label>
                <input type="text" id="af-gp-name" name="name" required data-normalize="name" minlength="5" maxlength="80" autocomplete="off" data-lpignore="true" data-1p-ignore placeholder="<?php esc_attr_e('Nombres y apellidos', 'twentytwentyfive-child'); ?>">
              </div>

              <div class="agp-field">
                <label for="af-gp-email"><?php esc_html_e('Correo electrónico', 'twentytwentyfive-child'); ?></label>
                <input type="email" id="af-gp-email" readonly tabindex="-1" aria-describedby="af-gp-email-hint">
                <small id="af-gp-email-hint"><?php esc_html_e('Es el correo al que llegó tu enlace.', 'twentytwentyfive-child'); ?></small>
              </div>

              <div class="agp-field">
                <label for="af-gp-phone"><?php esc_html_e('Teléfono', 'twentytwentyfive-child'); ?> <abbr title="<?php esc_attr_e('Obligatorio', 'twentytwentyfive-child'); ?>">*</abbr></label>
                <input type="tel" id="af-gp-phone" name="phone" inputmode="numeric" pattern="[0-9]{7,10}" maxlength="10" autocomplete="off" data-lpignore="true" data-1p-ignore required placeholder="0991234567">
              </div>

              <div class="agp-field">
                <label for="af-gp-id-type"><?php esc_html_e('Tipo de identificación', 'twentytwentyfive-child'); ?> <abbr title="<?php esc_attr_e('Obligatorio', 'twentytwentyfive-child'); ?>">*</abbr></label>
                <select id="af-gp-id-type" name="id_type" required>
                  <option value="cedula"><?php esc_html_e('Cédula', 'twentytwentyfive-child'); ?></option>
                  <option value="ruc"><?php esc_html_e('RUC', 'twentytwentyfive-child'); ?></option>
                  <option value="pasaporte"><?php esc_html_e('Pasaporte', 'twentytwentyfive-child'); ?></option>
                </select>
              </div>

              <div class="agp-field">
                <label for="af-gp-id-number"><?php esc_html_e('Número de identificación', 'twentytwentyfive-child'); ?> <abbr title="<?php esc_attr_e('Obligatorio', 'twentytwentyfive-child'); ?>">*</abbr></label>
                <input type="text" id="af-gp-id-number" name="id_number" inputmode="numeric" maxlength="13" autocomplete="off" required aria-describedby="af-gp-id-hint">
                <small id="af-gp-id-hint"><?php esc_html_e('Solo números: 10 dígitos para cédula.', 'twentytwentyfive-child'); ?></small>
              </div>

              <div class="agp-field">
                <label for="af-gp-nationality"><?php esc_html_e('Nacionalidad', 'twentytwentyfive-child'); ?> <abbr title="<?php esc_attr_e('Obligatorio', 'twentytwentyfive-child'); ?>">*</abbr></label>
                <select id="af-gp-nationality" name="nationality" required>
                  <option value=""><?php esc_html_e('Selecciona…', 'twentytwentyfive-child'); ?></option>
                  <?php if (class_exists('Arriendo_Facil_Guest')) : ?>
                    <?php foreach (Arriendo_Facil_Guest::get_nationality_options() as $af_nat_value => $af_nat_label) : ?>
                      <option value="<?php echo esc_attr($af_nat_value); ?>"><?php echo esc_html($af_nat_label); ?></option>
                    <?php endforeach; ?>
                  <?php endif; ?>
                </select>
              </div>

              <div class="agp-field">
                <label for="af-gp-birth-city"><?php esc_html_e('Ciudad de nacimiento', 'twentytwentyfive-child'); ?> <em><?php esc_html_e('(opcional)', 'twentytwentyfive-child'); ?></em></label>
                <input type="text" id="af-gp-birth-city" name="birth_city" maxlength="150" autocomplete="off" placeholder="<?php esc_attr_e('Ej: Quito', 'twentytwentyfive-child'); ?>">
              </div>

              <div class="agp-field agp-field--wide">
                <label for="af-gp-income"><?php esc_html_e('Rango de ingresos mensuales', 'twentytwentyfive-child'); ?> <abbr title="<?php esc_attr_e('Obligatorio', 'twentytwentyfive-child'); ?>">*</abbr></label>
                <select id="af-gp-income" name="income_range" required>
                  <option value=""><?php esc_html_e('Selecciona…', 'twentytwentyfive-child'); ?></option>
                  <?php if (class_exists('Arriendo_Facil_Guest')) : ?>
                    <?php foreach (Arriendo_Facil_Guest::get_income_range_options() as $af_inc_value => $af_inc_label) : ?>
                      <option value="<?php echo esc_attr($af_inc_value); ?>"><?php echo esc_html($af_inc_label); ?></option>
                    <?php endforeach; ?>
                  <?php endif; ?>
                </select>
                <small><?php esc_html_e('Se contrasta con tu comprobante de ingresos.', 'twentytwentyfive-child'); ?></small>
              </div>
            </div>
          </section>

          <section class="agp-section" data-agp-section>
            <header class="agp-section__head">
              <span class="agp-section__num">2</span>
              <div>
                <h2 class="agp-h2"><?php esc_html_e('Tus documentos', 'twentytwentyfive-child'); ?></h2>
                <p><?php esc_html_e('Solo en PDF, máximo 10 MB cada uno. Toca o arrastra el archivo.', 'twentytwentyfive-child'); ?></p>
              </div>
            </header>

            <div class="agp-docs">
              <?php $agp_drop('af-gp-doc-cedula', 'guest_cedula_papeleta_pdf', __('Copia de tu documento de identidad', 'twentytwentyfive-child'), __('Cédula, RUC o pasaporte', 'twentytwentyfive-child'), true); ?>

              <div class="agp-docs__foreign" id="af-gp-foreign" hidden>
                <?php $agp_drop('af-gp-doc-antecedentes', 'guest_antecedentes_penales_pdf', __('Antecedentes penales', 'twentytwentyfive-child'), __('Requerido para extranjeros', 'twentytwentyfive-child'), true, true); ?>
              </div>

              <fieldset class="agp-income">
                <legend>
                  <?php esc_html_e('Comprobante de ingresos', 'twentytwentyfive-child'); ?> <abbr title="<?php esc_attr_e('Obligatorio', 'twentytwentyfive-child'); ?>">*</abbr>
                  <small><?php esc_html_e('Sube uno de los dos', 'twentytwentyfive-child'); ?></small>
                </legend>
                <div class="agp-income__grid">
                  <?php $agp_drop('af-gp-doc-laboral', 'guest_certificado_laboral_pdf', __('Certificado laboral', 'twentytwentyfive-child'), __('Emitido por tu empleador', 'twentytwentyfive-child')); ?>
                  <?php $agp_drop('af-gp-doc-banco', 'guest_certificado_bancario_pdf', __('Certificado bancario', 'twentytwentyfive-child'), __('Emitido por tu banco', 'twentytwentyfive-child')); ?>
                </div>
              </fieldset>
            </div>
          </section>

          <section class="agp-section agp-section--last" data-agp-section>
            <header class="agp-section__head">
              <span class="agp-section__num">3</span>
              <div>
                <h2 class="agp-h2"><?php esc_html_e('Confirma y envía', 'twentytwentyfive-child'); ?></h2>
                <p><?php esc_html_e('Tu administrador revisará la información y se pondrá en contacto contigo.', 'twentytwentyfive-child'); ?></p>
              </div>
            </header>

            <div class="agp-consent">
              <?php if (class_exists('Arriendo_Facil_Consent')) { Arriendo_Facil_Consent::render('tenant_signup'); } ?>
            </div>

            <div class="agp-actions af-guest-profile-actions">
              <button id="af-guest-profile-submit" type="submit" class="agp-btn">
                <span data-agp-submit-label><?php esc_html_e('Enviar mi información', 'twentytwentyfive-child'); ?></span>
                <svg class="agp-btn__icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m13 6 6 6-6 6"/></svg>
              </button>
            </div>

            <p class="agp-fine">
              <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2 4 6v6c0 5 3.4 8.5 8 10 4.6-1.5 8-5 8-10V6z"/></svg>
              <?php esc_html_e('Tus datos y documentos se guardan cifrados y solo los ve tu administrador.', 'twentytwentyfive-child'); ?>
            </p>
          </section>
        </form>

        <section class="agp-success" id="agp-success" hidden aria-live="polite">
          <span class="agp-success__badge" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>
          </span>
          <h2 class="agp-h2"><?php esc_html_e('¡Listo, recibimos tu información!', 'twentytwentyfive-child'); ?></h2>
          <p data-agp-success-text><?php esc_html_e('Tu administrador la revisará y se pondrá en contacto contigo.', 'twentytwentyfive-child'); ?></p>
          <a class="agp-btn agp-btn--ghost" href="<?php echo esc_url(home_url('/')); ?>"><?php esc_html_e('Ir al inicio', 'twentytwentyfive-child'); ?></a>
        </section>
      </div>
    </section>
  </div>
</main>

<?php get_footer(); ?>
