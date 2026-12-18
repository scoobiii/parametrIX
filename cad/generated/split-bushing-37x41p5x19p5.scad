/*
 * ParametrIX / CAD
 * Adaptador bipartido de bengala: mesa nominal Ø41.5 mm -> tubo Ø37 mm
 *
 * MODELO CONCEITUAL / VERIFICACAO DIMENSIONAL — NAO LIBERADO PARA FABRICACAO.
 * Aplicacao: componente de fixacao de suspensao/direcao. Validar material,
 * tolerancias, interferencias, pressao de contato, torque e resistencia
 * com responsavel tecnico antes de qualquer usinagem ou uso.
 *
 * Unidades: mm
 */
$fn = 180;

// Cotas nominais fornecidas pelo usuario
od_nominal = 41.50;       // diametro externo nominal
id_nominal = 37.00;       // diametro interno nominal
axial_length = 19.50;     // comprimento axial
slit_width = 2.50;        // abertura longitudinal
part_count = 6;

// Apresentacao
columns = 3;
spacing = 5.0;

// Tolerancias explicitamente zeradas: medir as pecas reais antes de ajustar.
od_clearance_diametral = 0.00;
id_clearance_diametral = 0.00;
od = od_nominal - od_clearance_diametral;
id = id_nominal + id_clearance_diametral;

assert(od > id, "OD deve ser maior que ID.");
assert(slit_width > 0 && slit_width < od, "Fenda invalida.");
assert(axial_length > 0, "Comprimento axial invalido.");

module split_bushing() {
    difference() {
        cylinder(d = od, h = axial_length);
        translate([0, 0, -0.1])
            cylinder(d = id, h = axial_length + 0.2);

        // Fenda radial passante, largura tangencial nominal de 2.50 mm.
        // Alinhar com a abertura da abraçadeira da mesa.
        translate([0, -slit_width / 2, -0.1])
            cube([od / 2 + 1, slit_width, axial_length + 0.2]);
    }
}

// Seis unidades identicas, organizadas em 3 colunas x 2 linhas.
for (i = [0 : part_count - 1]) {
    col = i % columns;
    row = floor(i / columns);
    translate([col * (od + spacing), row * (od + spacing), 0])
        split_bushing();
}

// Cotas nominais: DE 41.50 | DI 37.00 | L 19.50 | fenda 2.50 | qtd. 6
// Parede radial nominal: 2.25 mm.
//
// AVISO: modelo conceitual para verificacao dimensional, NAO liberado para
// fabricacao ou uso em suspensao/direcao. Exige validacao de material,
// tolerancias, fechamento da mesa, contato, torque e resistencia estrutural.
