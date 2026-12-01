
import mongoose from 'mongoose';

const tanqueoSchema = new mongoose.Schema(
  {
    uid: {
      type: String,
      required: true,
      index: true
    },
    fecha: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/
    },
    litros: {
      type: Number,
      required: true,
      min: 0
    },
    precioPorLitro: {
      type: Number,
      required: true,
      min: 0
    },
    odometro: {
      type: Number,
      required: true,
      min: 0
    },
    costoCarga: {
      type: Number,
      required: true,
      min: 0
    },
    consumo: {
      type: Number,
      default: null
    },
    costoPorKm: {
      type: Number,
      default: null
    }
  },
  {
    timestamps: true,
    versionKey: false
  }
);

tanqueoSchema.index({ uid: 1, odometro: 1, fecha: 1 });

const Tanqueo = mongoose.model('Tanqueo', tanqueoSchema);

export default Tanqueo;
