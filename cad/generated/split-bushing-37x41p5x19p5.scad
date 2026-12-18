/*
 * ParametrIX / CAD
 * Buchas bipartidas de aluminio — conjunto para mesa Ø41.50 / bengala Ø37.50
 *
 * MODELO CONCEITUAL / VERIFICACAO DIMENSIONAL — NAO LIBERADO PARA FABRICACAO.
 * Componente associado a fixacao de suspensao/direcao. Exige validacao
 * estrutural, de material, tolerancias, contato, torque e fechamento da mesa.
 * Unidades: mm.
 */
$fn = 180;

// Dimensoes nominais comuns
od_nominal = 41.50;       // DE
id_nominal = 37.50;       // DI
slit_width = 2.50;        // fenda longitudinal passante
od_clearance_diametral = 0.00;
id_clearance_diametral = 0.00;

// Lotes solicitados: [comprimento axial, quantidade]
bushing_batches = [
    [19.50, 2],
    [39.00, 2]
];

// Layout de apresentacao
spacing = 6.0;
columns = 2;

od = od_nominal - od_clearance_diametral;
id = id_nominal + id_clearance_diametral;
radial_wall = (od - id) / 2;

assert(od > id, "DE deve ser maior que DI.");
assert(slit_width > 0 && slit_width < od, "Largura da fenda invalida.");
assert(radial_wall > 0, "Parede radial invalida.");

module split_bushing(axial_length) {
    assert(axial_length > 0, "Comprimento axial invalido.");
    difference() {
        cylinder(d = od, h = axial_length);
        translate([0, 0, -0.1])
            cylinder(d = id, h = axial_length + 0.2);

        // Fenda longitudinal radial passante, 2.50 mm de largura.
        // Orientar/alinha-la com a fenda da mesa na montagem.
        translate([0, -slit_width / 2, -0.1])
            cube([od / 2 + 1, slit_width, axial_length + 0.2]);
    }
}

// Gera 2 buchas de 19.50 mm e 2 buchas de 39.00 mm.
index = 0;
for (batch = bushing_batches) {
    axial_length = batch[0];
    quantity = batch[1];

    for (n = [0 : quantity - 1]) {
        col = index % columns;
        row = floor(index / columns);
        translate([
            col * (od + spacing),
            row * (od + spacing),
            0
        ]) split_bushing(axial_length);
        index = index + 1;
    }
}

// Tabela nominal:
// Lote A: DE 41.50 | DI 37.50 | L 19.50 | fenda 2.50 | qtd. 02
// Lote B: DE 41.50 | DI 37.50 | L 39.00 | fenda 2.50 | qtd. 02
// Parede radial calculada: (41.50 - 37.50) / 2 = 2.00 mm.
// Parede diametral total: 4.00 mm.
//
// AVISO: a cota de parede 2.25 mm informada nao e compativel com DE/DI.
// Este modelo prioriza os diametros especificados e calcula parede = 2.00 mm.
// Tolerancias zeradas: medir mesa e bengala reais antes de dimensionar ajustes.
// NAO fabricar ou utilizar em suspensao/direcao sem validacao tecnica.
