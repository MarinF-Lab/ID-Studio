package cl.idstudio.clientes

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class EnlacesTest {
    @Test
    fun soloCanalesDeContacto() {
        listOf("https://wa.me/56900000001?text=Hola", "https://www.instagram.com/negocio/", "mailto:a@ejemplo.cl?subject=Hola")
            .forEach { assertTrue(it, permitido(it)) }
        listOf("http://wa.me/1", "https://wa.me.ejemplo.cl/", "https://www.instagram.com.ejemplo.cl/", "intent:#Intent;end", "file:///data", "javascript:alert(1)", "https://ejemplo.cl/mailto:")
            .forEach { assertFalse(it, permitido(it)) }
    }
}
